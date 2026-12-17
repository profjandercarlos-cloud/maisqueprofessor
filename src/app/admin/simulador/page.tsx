import { db } from "@/lib/db";
import { escolherNoCatalogoOpenAI, validarEscolhas } from "@/lib/ai-engine/selecao-catalogo-openai";
import { formatDiagnosticInput } from "@/lib/ai-engine/format-diagnostic-input";
import { getStepBySlug } from "@/lib/diagnostico/steps";
import { filtrarCandidatos, impactoDosFiltros, lerCondicoes } from "@/lib/rodadas/candidatos";
import { LIMITE_DE_IDEIAS_PARA_A_IA, carregarCatalogoAprovado } from "@/lib/rodadas/executar-catalogo";
import { PESOS_PADRAO, lerPerfil, preSelecionar, type Pesos } from "@/lib/rodadas/pontuacao";
import { deepGet, deepSet } from "@/lib/wizard/deep-set";

// Simulador da seleção: o administrador escolhe as respostas de um perfil, vê quantas ideias cada condição
// elimina, o ranking por pontos (com os pesos que quiser) e, se pedir, o que a IA escolheria. Só a IA custa.
export const maxDuration = 120;

type Params = Record<string, string | string[] | undefined>;

// Perguntas do formulário, na ordem em que aparecem.
const CAMPOS = [
  "investimento-inicial",
  "cidade-presencial",
  "idiomas",
  "horas-por-semana",
  "distancia-educacao",
  "formatos-aceitos",
  "criacao-modelos-receita",
  "capacidades-selecionadas",
  "areas-para-aprender",
  "publico-desejado",
  "entrega-preferida",
  "prioridade-agora",
  "ja-cobrou",
  "primeiros-clientes",
] as const;

const NIVEIS = [
  { value: "nao_incomoda", label: "Não me incomoda" },
  { value: "prefiro_evitar", label: "Prefiro evitar" },
  { value: "nao_aceito", label: "Não aceito" },
];

const lista = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);

function respostasDoFormulario(p: Params): Record<string, unknown> {
  let answers: Record<string, unknown> = {};
  for (const slug of CAMPOS) {
    const st = getStepBySlug(slug);
    if (!st || !("path" in st)) continue;
    if (st.type === "multi-select") answers = deepSet(answers, st.path, lista(p[slug]));
    else if (typeof p[slug] === "string" && p[slug]) answers = deepSet(answers, st.path, p[slug]);
  }
  answers = deepSet(answers, ["blocoD", "preferenciasEstruturais"], {
    exposicaoPublica: typeof p.pref_exposicao === "string" ? p.pref_exposicao : "nao_incomoda",
    rendaVariavel: typeof p.pref_renda === "string" ? p.pref_renda : "nao_incomoda",
  });
  if (typeof p.disciplina === "string" && p.disciplina.trim()) {
    answers = deepSet(answers, ["blocoPraticas", "disciplinaEtapa"], p.disciplina.trim());
  }
  return answers;
}

function pesosDoFormulario(p: Params): Pesos {
  const pesos = { ...PESOS_PADRAO };
  for (const k of Object.keys(pesos) as (keyof Pesos)[]) {
    const v = Number(typeof p[`w_${k}`] === "string" ? p[`w_${k}`] : NaN);
    if (Number.isFinite(v)) pesos[k] = v;
  }
  return pesos;
}

const caixa = "rounded-md border border-line bg-paper px-2.5 py-1.5 text-[13px]";

function Campo({ slug, answers }: { slug: (typeof CAMPOS)[number]; answers: Record<string, unknown> }) {
  const st = getStepBySlug(slug);
  if (!st || !("path" in st) || (st.type !== "single-select" && st.type !== "multi-select")) return null;
  const atual = deepGet(answers, st.path);
  return (
    <fieldset className="flex flex-col gap-1 text-[13px]">
      <legend className="mb-1 font-semibold text-petrol">{st.question}</legend>
      {st.type === "single-select" ? (
        <select name={slug} defaultValue={typeof atual === "string" ? atual : ""} className={caixa}>
          <option value="">(sem resposta)</option>
          {st.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <div className="flex max-h-40 flex-col gap-0.5 overflow-y-auto rounded-md border border-line p-2">
          {st.options.map((o) => (
            <label key={o.value} className="flex items-start gap-2">
              <input
                type="checkbox"
                name={slug}
                value={o.value}
                defaultChecked={Array.isArray(atual) && (atual as string[]).includes(o.value)}
                className="mt-[3px]"
              />
              <span>{o.label}</span>
            </label>
          ))}
        </div>
      )}
    </fieldset>
  );
}

export default async function SimuladorPage({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const email = typeof p.email === "string" ? p.email.trim() : "";
  const submetido = p.ir === "1";

  let respostasDoUsuario: Record<string, unknown> | null = null;
  let erroDeEmail: string | null = null;
  if (email) {
    const d = await db.diagnostic.findFirst({ where: { user: { email } }, orderBy: { createdAt: "desc" }, select: { answers: true } });
    if (d) respostasDoUsuario = d.answers as Record<string, unknown>;
    else erroDeEmail = "Nenhum diagnóstico encontrado para esse e-mail.";
  }

  const answers = submetido ? respostasDoFormulario(p) : (respostasDoUsuario ?? {});
  const pesos = pesosDoFormulario(p);
  const catalogo = await carregarCatalogoAprovado();
  const condicoes = lerCondicoes(answers);
  const perfil = lerPerfil(answers);
  const impacto = impactoDosFiltros(catalogo, condicoes);
  const { candidatos, afrouxouRestricoes } = filtrarCandidatos({
    todos: catalogo,
    jaOferecidas: new Set(),
    condicoes,
    motivos: [],
    minimo: 12,
  });
  const ranking = preSelecionar(candidatos, perfil, 25, pesos);
  const pref = (deepGet(answers, ["blocoD", "preferenciasEstruturais"]) ?? {}) as Record<string, string>;

  // A IA só roda quando o administrador pede (custa cerca de US$ 0,15 por clique).
  let escolhidas: { titulo: string; base: string; melhor: boolean }[] | null = null;
  let fioDaIA: { nome: string; explicacao: string; nichoSecundario: string | null } | null = null;
  let erroDaIA: string | null = null;
  if (p.ia === "1" && submetido) {
    try {
      // Como no app: a IA lê todas as ideias que passaram nos filtros (até o limite) e acha o fio condutor.
      const lidas = candidatos.length <= LIMITE_DE_IDEIAS_PARA_A_IA ? candidatos : ranking.map((x) => x.candidato);
      const selecao = await escolherNoCatalogoOpenAI({
        perfilDaPessoa: formatDiagnosticInput({ answers: answers as never }),
        candidatos: lidas,
        quantidade: Math.min(5, lidas.length),
        guardados: [],
        motivos: [],
        afrouxouRestricoes,
      });
      fioDaIA = selecao.fio;
      const escolhas = validarEscolhas(selecao.escolhas, lidas, 5);
      const porOrigem = new Map(catalogo.map((c) => [c.origemId, c.nome]));
      escolhidas = escolhas.map((e) => ({ titulo: porOrigem.get(e.id) ?? e.id, base: e.baseNoHistorico, melhor: e.melhorCombinacao }));
    } catch (err) {
      erroDaIA = err instanceof Error ? err.message : "Erro ao chamar a IA.";
    }
  }

  return (
    <div className="flex flex-col gap-7">
      <section>
        <h1 className="mb-1 font-serif text-2xl font-medium tracking-tight text-petrol">Simulador da seleção de ideias</h1>
        <p className="max-w-[75ch] text-[13.5px] leading-[1.55] text-ink-muted">
          Escolha as respostas de um perfil e veja quantas ideias cada condição elimina e o ranking por pontos. Os pesos podem ser
          alterados. Nada aqui grava dados. Só o botão &quot;Rodar a IA&quot; tem custo (cerca de US$ 0,15 a cada clique).
        </p>
      </section>

      <form method="get" className="flex flex-col gap-4 rounded-lg border border-line bg-paper-raised p-4">
        <input type="hidden" name="ir" value="1" />
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-[13px]">
            <span className="font-semibold text-petrol">Carregar as respostas de um usuário (e-mail)</span>
            <input name="email" defaultValue={email} className={`${caixa} w-72`} />
          </label>
          <button
            type="submit"
            formAction="/admin/simulador"
            name="ir"
            value="0"
            className="rounded-lg border border-petrol px-3 py-1.5 text-[13px] font-semibold text-petrol hover:bg-gold-soft"
          >
            Carregar
          </button>
          {erroDeEmail ? <span className="text-[13px] text-role-3">{erroDeEmail}</span> : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {CAMPOS.map((slug) => (
            <Campo key={slug} slug={slug} answers={answers} />
          ))}
          <fieldset className="flex flex-col gap-1 text-[13px]">
            <legend className="mb-1 font-semibold text-petrol">Exposição pública frequente</legend>
            <select name="pref_exposicao" defaultValue={pref.exposicaoPublica ?? "nao_incomoda"} className={caixa}>
              {NIVEIS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </fieldset>
          <fieldset className="flex flex-col gap-1 text-[13px]">
            <legend className="mb-1 font-semibold text-petrol">Renda predominantemente variável</legend>
            <select name="pref_renda" defaultValue={pref.rendaVariavel ?? "nao_incomoda"} className={caixa}>
              {NIVEIS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </fieldset>
          <fieldset className="flex flex-col gap-1 text-[13px]">
            <legend className="mb-1 font-semibold text-petrol">Disciplina e etapa (texto livre)</legend>
            <input
              name="disciplina"
              defaultValue={String(deepGet(answers, ["blocoPraticas", "disciplinaEtapa"]) ?? "")}
              placeholder="Ex.: Matemática no ensino médio"
              className={caixa}
            />
          </fieldset>
        </div>

        <fieldset className="flex flex-wrap gap-3 text-[13px]">
          <legend className="mb-1 font-semibold text-petrol">Pesos da pontuação</legend>
          {(Object.keys(PESOS_PADRAO) as (keyof Pesos)[]).map((k) => (
            <label key={k} className="flex flex-col gap-1">
              <span className="text-ink-muted">{k}</span>
              <input name={`w_${k}`} type="number" step="0.5" defaultValue={pesos[k]} className={`${caixa} w-20`} />
            </label>
          ))}
        </fieldset>

        <div className="flex flex-wrap gap-3">
          <button type="submit" className="rounded-lg bg-gold px-4 py-2 text-[13.5px] font-semibold text-paper hover:opacity-90">
            Simular (grátis)
          </button>
          <button
            type="submit"
            name="ia"
            value="1"
            className="rounded-lg border border-petrol px-4 py-2 text-[13.5px] font-semibold text-petrol hover:bg-gold-soft"
          >
            Rodar a IA (cerca de US$ 0,25)
          </button>
        </div>
      </form>

      <section>
        <h2 className="mb-2 font-serif text-lg font-medium tracking-tight text-petrol">1. O que cada condição elimina</h2>
        <p className="mb-2 text-[13.5px] text-ink">
          Catálogo aprovado: <strong>{catalogo.length}</strong> ideias. Depois de todos os filtros sobram{" "}
          <strong>{candidatos.length}</strong>
          {afrouxouRestricoes ? " (o app afrouxou condições para chegar ao mínimo de 12)" : ""}.
        </p>
        {impacto.length === 0 ? (
          <p className="text-[13.5px] text-ink-muted">Nenhuma condição elimina ideias neste perfil.</p>
        ) : (
          <table className="w-full max-w-[520px] text-left text-[13px]">
            <thead>
              <tr className="text-[11px] tracking-wide text-ink-muted uppercase">
                <th className="py-1 pr-3">Condição</th>
                <th className="py-1">Ideias eliminadas sozinha</th>
              </tr>
            </thead>
            <tbody>
              {impacto.map((i) => (
                <tr key={i.id} className="border-t border-line">
                  <td className="py-1.5 pr-3">{i.rotulo}</td>
                  <td className="py-1.5">{i.elimina}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section>
        <h2 className="mb-2 font-serif text-lg font-medium tracking-tight text-petrol">2. As 25 de mais pontos (o que a IA leria)</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead>
              <tr className="text-[11px] tracking-wide text-ink-muted uppercase">
                <th className="py-1 pr-3">#</th>
                <th className="py-1 pr-3">Ideia</th>
                <th className="py-1 pr-3">Família</th>
                <th className="py-1 pr-3">Cliente</th>
                <th className="py-1 pr-3">Pontos</th>
                <th className="py-1">Por critério</th>
              </tr>
            </thead>
            <tbody>
              {ranking.map((x, i) => (
                <tr key={x.candidato.origemId} className="border-t border-line align-top">
                  <td className="py-1.5 pr-3">{i + 1}</td>
                  <td className="py-1.5 pr-3 font-medium">{x.candidato.nome}</td>
                  <td className="py-1.5 pr-3 whitespace-nowrap">{x.candidato.ficha.familia}</td>
                  <td className="py-1.5 pr-3 whitespace-nowrap">{x.candidato.ficha.clienteTipico}</td>
                  <td className="py-1.5 pr-3 font-semibold">{x.pontos.total}</td>
                  <td className="py-1.5 text-ink-muted">
                    {Object.entries(x.pontos.porCriterio)
                      .filter(([, v]) => v !== 0)
                      .map(([k, v]) => `${k} ${v > 0 ? "+" : ""}${v}`)
                      .join(", ") || "sem pontos"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[12.5px] text-ink-muted">{Math.max(0, candidatos.length - ranking.length)} ideias passaram nos filtros mas ficaram fora dos 25.</p>
      </section>

      {escolhidas || erroDaIA ? (
        <section>
          <h2 className="mb-2 font-serif text-lg font-medium tracking-tight text-petrol">3. O que a IA escolheu</h2>
          {fioDaIA ? (
            <div className="mb-3 rounded-lg border border-gold bg-gold-soft px-4 py-3 text-[13.5px] leading-[1.55] text-ink">
              <p className="font-semibold text-petrol">Fio condutor: {fioDaIA.nome}</p>
              <p>{fioDaIA.explicacao}</p>
              {fioDaIA.nichoSecundario ? <p className="text-ink-muted">Também: {fioDaIA.nichoSecundario}</p> : null}
            </div>
          ) : null}
          {erroDaIA ? (
            <p className="text-[13.5px] text-role-3">{erroDaIA}</p>
          ) : (
            <ol className="flex list-decimal flex-col gap-1 pl-5 text-[13.5px] text-ink">
              {escolhidas!.map((e) => (
                <li key={e.titulo}>
                  {e.titulo} <span className="text-ink-muted">({e.base.toLowerCase()}{e.melhor ? ", melhor combinação" : ""})</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      ) : null}
    </div>
  );
}
