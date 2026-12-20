import { SubmitButton } from "@/components/submit-button";
import { db } from "@/lib/db";
import { CATEGORIAS_IDEIAS, categoriaValida } from "@/lib/ideias/categorias";
import { textoDoGanho } from "@/lib/rodadas/comparativo";
import { lerFicha } from "@/lib/ideias/ficha";
import type { CaminhoRendaStatus } from "@/generated/prisma/client";
import {
  desenvolverIdeias,
  desenvolverUmaIdeia,
  excluirIdeiaRejeitada,
  excluirTodasAsRejeitadas,
  gerarFichasFaltantes,
  gerarNovasIdeias,
  revisarIdeia,
} from "./actions";

// Desenvolver ideias e gerar propostas chamam a IA (até alguns minutos).
export const maxDuration = 300;

const RETORNO = "/admin/pequenos-negocios";

const STATUS_LABELS: Record<CaminhoRendaStatus, string> = {
  PROPOSTA: "Proposta",
  PENDENTE_REVISAO: "Pendente",
  APROVADO: "Aprovada",
  REJEITADO: "Rejeitada",
};
const STATUS_FILTER_MAP: Record<string, CaminhoRendaStatus> = {
  proposta: "PROPOSTA",
  pendente: "PENDENTE_REVISAO",
  aprovado: "APROVADO",
  rejeitado: "REJEITADO",
};
const FILTRO_DO_STATUS: Record<CaminhoRendaStatus, string> = {
  PROPOSTA: "proposta",
  PENDENTE_REVISAO: "pendente",
  APROVADO: "aprovado",
  REJEITADO: "rejeitado",
};
const STATUS_ROW_COLORS: Record<CaminhoRendaStatus, string> = {
  PROPOSTA: "border-blue-300 bg-blue-50",
  PENDENTE_REVISAO: "border-yellow-300 bg-yellow-50",
  APROVADO: "border-green-300 bg-green-50",
  REJEITADO: "border-red-300 bg-red-50",
};
const STATUS_BADGE_COLORS: Record<CaminhoRendaStatus, string> = {
  PROPOSTA: "bg-blue-200 text-blue-900",
  PENDENTE_REVISAO: "bg-yellow-200 text-yellow-900",
  APROVADO: "bg-green-200 text-green-900",
  REJEITADO: "bg-red-200 text-red-900",
};
const ORDEM_DOS_STATUS: CaminhoRendaStatus[] = ["PROPOSTA", "PENDENTE_REVISAO", "APROVADO", "REJEITADO"];

function href(status?: string, categoria?: string, q?: string) {
  const p = new URLSearchParams();
  if (status) p.set("status", status);
  if (categoria) p.set("categoria", categoria);
  if (q) p.set("q", q);
  const qs = p.toString();
  return `${RETORNO}${qs ? `?${qs}` : ""}`;
}

const chip = (ativo: boolean) =>
  `rounded-full border px-3 py-1 text-[12.5px] font-medium transition-colors ${
    ativo ? "border-petrol bg-petrol text-white" : "border-line text-ink hover:border-petrol hover:text-petrol"
  }`;
const botao = "rounded-lg px-3 py-1.5 text-[12.5px] font-semibold";
const campo = "rounded-md border border-line bg-paper px-2.5 py-1.5 text-[13px]";

export default async function IdeiasAdminPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const str = (k: string) => (typeof query[k] === "string" ? (query[k] as string) : undefined);
  const status = str("status") ? STATUS_FILTER_MAP[str("status")!] : undefined;
  const categoria = str("categoria") && categoriaValida(str("categoria")!) ? str("categoria") : undefined;
  const q = str("q")?.trim() || undefined;
  const msg = str("msg");
  const error = str("error");

  const [ideias, todas] = await Promise.all([
    db.ideiaNegocio.findMany({
      where: {
        ...(status ? { status } : {}),
        ...(categoria ? { categoria } : {}),
        ...(q ? { nome: { contains: q, mode: "insensitive" as const } } : {}),
      },
      orderBy: [{ ordem: "asc" }],
      select: { id: true, nome: true, resumo: true, categoria: true, status: true, ficha: true, fichaRevisadaEm: true, dados: true, conteudo: true },
    }),
    db.ideiaNegocio.findMany({ select: { status: true, categoria: true, ficha: true } }),
  ]);

  const porStatus = new Map<CaminhoRendaStatus, number>();
  const porCategoria = new Map<string, number>();
  for (const i of todas) {
    porStatus.set(i.status, (porStatus.get(i.status) ?? 0) + 1);
    porCategoria.set(i.categoria, (porCategoria.get(i.categoria) ?? 0) + 1);
  }
  // Só as áreas que já têm alguma ideia no banco: a mesma lista nos filtros e no gerador.
  const areasComIdeias = CATEGORIAS_IDEIAS.filter((c) => porCategoria.has(c.id));
  const aprovadasNaArea = (id: string) => todas.filter((i) => i.categoria === id && i.status === "APROVADO").length;
  // Sem ficha ou com ficha no formato antigo (que o sistema não lê mais): as duas precisam ser geradas de novo.
  const semFicha = todas.filter((i) => i.status !== "PROPOSTA" && !lerFicha(i.ficha)).length;

  const grupos = CATEGORIAS_IDEIAS.map((c) => ({ categoria: c, itens: ideias.filter((i) => i.categoria === c.id) })).filter((g) => g.itens.length > 0);
  const temProposta = ideias.some((i) => i.status === "PROPOSTA");

  return (
    <div className="flex flex-col gap-6">
      <section>
        <h1 className="mb-1 font-serif text-2xl font-medium tracking-tight text-petrol">Ideias de negócios</h1>
        <p className="max-w-[78ch] text-[13.5px] leading-[1.55] text-ink-muted">
          Tudo o que está no banco, por área. Só as <b>aprovadas</b> aparecem para os professores. Você pode mudar a decisão
          quando quiser, inclusive reprovar uma ideia já aprovada. As <b>propostas</b> têm só nome e resumo: desenvolva as que
          valem a pena e depois aprove ou rejeite.
        </p>
      </section>

      {msg ? <p className="rounded-lg border border-gold bg-gold-soft px-4 py-2.5 text-[13.5px] text-ink">{msg}</p> : null}
      {error ? <p className="rounded-lg border border-role-3 bg-paper px-4 py-2.5 text-[13.5px] text-role-3">{error}</p> : null}

      <details className="rounded-[var(--radius-app)] border border-gold bg-paper-raised p-4" open={!ideias.length || Boolean(str("gerar"))}>
        <summary className="cursor-pointer font-serif text-[16px] font-medium text-petrol">Gerar ideias novas com a IA</summary>
        <form action={gerarNovasIdeias.bind(null, RETORNO)} className="mt-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-col gap-1 text-[13px]">
              <span className="font-semibold text-petrol">Área</span>
              <select name="area" defaultValue="" className={campo}>
                <option value="">Qualquer área (a IA escolhe)</option>
                {areasComIdeias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nome} ({aprovadasNaArea(c.id)} aprovada{aprovadasNaArea(c.id) === 1 ? "" : "s"})
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[13px]">
              <span className="font-semibold text-petrol">Quantas</span>
              <input name="quantidade" type="number" min={1} max={10} defaultValue={5} className={`${campo} w-20`} />
            </label>
          </div>
          <label className="flex flex-col gap-1 text-[13px]">
            <span className="font-semibold text-petrol">Foco (opcional)</span>
            <input
              name="foco"
              maxLength={400}
              placeholder="Ex.: professores de línguas; quem tem até 4 horas por semana; serviços para famílias"
              className={campo}
            />
          </label>
          <label className="flex items-center gap-2 text-[13px]">
            <input type="checkbox" name="lacunas" defaultChecked />
            <span>Priorizar as lacunas do banco (clientes, pouca venda, poucas horas, entrada fácil)</span>
          </label>
          <SubmitButton
            pendingText="Gerando ideias (cerca de 30 segundos)..."
            className={`${botao} self-start bg-gold text-paper hover:opacity-90`}
          >
            Gerar propostas
          </SubmitButton>
          <p className="text-[12.5px] text-ink-muted">
            A IA sugere só nome e resumo, sem repetir o que já existe (custo de poucos centavos). Quando você manda
            desenvolver, ela escreve o conteúdo completo e a ficha, com uma simulação hipotética que você revisa.
          </p>
        </form>
      </details>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <a href={href(undefined, categoria, q)} className={chip(!status)}>
            Todas ({todas.length})
          </a>
          {ORDEM_DOS_STATUS.map((s) => (
            <a key={s} href={href(FILTRO_DO_STATUS[s], categoria, q)} className={chip(status === s)}>
              {STATUS_LABELS[s]}s ({porStatus.get(s) ?? 0})
            </a>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={href(status ? FILTRO_DO_STATUS[status] : undefined, undefined, q)} className={chip(!categoria)}>
            Todas as áreas
          </a>
          {areasComIdeias.map((c) => (
            <a key={c.id} href={href(status ? FILTRO_DO_STATUS[status] : undefined, c.id, q)} className={chip(categoria === c.id)}>
              {c.curto} ({porCategoria.get(c.id) ?? 0})
            </a>
          ))}
        </div>
        <form method="get" className="flex flex-wrap items-center gap-2">
          {status ? <input type="hidden" name="status" value={FILTRO_DO_STATUS[status]} /> : null}
          {categoria ? <input type="hidden" name="categoria" value={categoria} /> : null}
          <input name="q" defaultValue={q} placeholder="Buscar pelo nome" className={`${campo} w-64`} />
          <button type="submit" className={`${botao} border border-line text-ink hover:border-petrol`}>
            Buscar
          </button>
        </form>
      </section>

      <form className="flex flex-col gap-7">
        <div className="flex flex-wrap items-center gap-3">
          {temProposta ? (
            <SubmitButton
              pendingText="Desenvolvendo (cerca de 1 minuto)..."
              formAction={desenvolverIdeias.bind(null, RETORNO)}
              className={`${botao} bg-gold text-paper hover:opacity-90`}
            >
              Desenvolver as propostas marcadas (até 3 por vez)
            </SubmitButton>
          ) : null}
          {semFicha > 0 ? (
            <SubmitButton
              pendingText="Gerando fichas..."
              formAction={gerarFichasFaltantes.bind(null, RETORNO)}
              className={`${botao} border border-petrol text-petrol hover:bg-gold-soft`}
            >
              Gerar as {semFicha} fichas que faltam ou estão desatualizadas
            </SubmitButton>
          ) : null}
          {status === "REJEITADO" && ideias.some((i) => i.status === "REJEITADO") ? (
            <details className="rounded-lg border border-role-3/50 bg-white/60 px-3 py-1.5 text-[12.5px]">
              <summary className="cursor-pointer font-semibold text-role-3">Excluir todas as rejeitadas desta lista…</summary>
              <p className="mt-2 max-w-[60ch] leading-[1.5] text-ink">
                Isso apaga de vez as ideias rejeitadas, sem como desfazer. Ideias que já foram oferecidas a professores ficam guardadas. O
                gerador de ideias usa os nomes que existem no banco para não repetir sugestões: depois de excluir, ele pode voltar a propor ideias parecidas.
              </p>
              <SubmitButton pendingText="Excluindo..." formAction={excluirTodasAsRejeitadas.bind(null, RETORNO)} className={`${botao} mt-2 bg-role-3 text-paper hover:opacity-90`}>
                Sim, excluir todas as rejeitadas
              </SubmitButton>
            </details>
          ) : null}
          <span className="text-[12.5px] text-ink-muted">{ideias.length} ideia(s) nesta lista</span>
        </div>

        {grupos.length === 0 ? <p className="text-[13.5px] text-ink-muted">Nenhuma ideia com esses filtros.</p> : null}

        {grupos.map(({ categoria: c, itens }) => (
          <section key={c.id}>
            <h2 className="font-serif text-lg font-medium tracking-tight text-petrol">{c.nome}</h2>
            <p className="mb-3 text-[12.5px] text-ink-muted">
              {itens.length} nesta lista
              {ORDEM_DOS_STATUS.map((s) => {
                const n = itens.filter((i) => i.status === s).length;
                return n > 0 ? ` · ${n} ${STATUS_LABELS[s].toLowerCase()}${n > 1 ? "s" : ""}` : "";
              }).join("")}
            </p>
            <ul className="flex flex-col gap-2">
              {itens.map((i) => {
                const ficha = lerFicha(i.ficha);
                const semConteudo = !i.conteudo || Object.keys(i.conteudo as object).length === 0;
                const dados = (i.dados ?? {}) as { origem?: string };
                const iaCriada = dados.origem === "gerada_por_ia" || dados.origem === "gerador" || dados.origem === "proposta";
                return (
                  <li key={i.id} className={`rounded-lg border px-4 py-3 ${STATUS_ROW_COLORS[i.status]}`}>
                    <div className="flex flex-wrap items-start gap-3">
                      {i.status === "PROPOSTA" ? (
                        <input type="checkbox" name="ideia" value={i.id} aria-label={`Marcar ${i.nome}`} className="mt-1" />
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <a href={`${RETORNO}/${i.id}`} className="text-[14.5px] font-semibold text-petrol hover:underline">
                            {i.nome}
                          </a>
                          <span className={`rounded-full px-2 py-[2px] font-mono text-[10px] tracking-wide uppercase ${STATUS_BADGE_COLORS[i.status]}`}>
                            {STATUS_LABELS[i.status]}
                          </span>
                          {iaCriada ? <span className="rounded-full bg-white/70 px-2 py-[2px] text-[10.5px] text-ink-muted">Criada pela IA</span> : null}
                          {ficha ? (
                            <span className="text-[11.5px] text-ink-muted">
                              {textoDoGanho(ficha.comoGanha) ?? "sem forma de ganhar"} · vender {ficha.exigeVender} · {ficha.horasSemanaInicio.minimo} a{" "}
                              {ficha.horasSemanaInicio.maximo} h
                              {i.fichaRevisadaEm ? "" : " · ficha não revisada"}
                            </span>
                          ) : i.status !== "PROPOSTA" && !semConteudo ? (
                            <span className="text-[11.5px] text-role-3">sem ficha</span>
                          ) : null}
                        </div>
                        <p className="mt-0.5 text-[13px] leading-[1.5] text-ink-muted">{i.resumo}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {i.status === "PROPOSTA" ? (
                          <>
                            <SubmitButton
                              pendingText="Desenvolvendo (1 minuto)..."
                              formAction={desenvolverUmaIdeia.bind(null, RETORNO, i.id)}
                              className={`${botao} bg-gold text-paper hover:opacity-90`}
                            >
                              Desenvolver
                            </SubmitButton>
                            <SubmitButton
                              pendingText="..."
                              formAction={revisarIdeia.bind(null, RETORNO, i.id, "REJEITADO")}
                              className={`${botao} border border-role-3 text-role-3 hover:bg-white/60`}
                            >
                              Retirar
                            </SubmitButton>
                          </>
                        ) : null}
                        {i.status === "PENDENTE_REVISAO" || (i.status === "REJEITADO" && !semConteudo) ? (
                          <SubmitButton pendingText="..." formAction={revisarIdeia.bind(null, RETORNO, i.id, "APROVADO")} className={`${botao} bg-gold text-paper hover:opacity-90`}>
                            Aprovar
                          </SubmitButton>
                        ) : null}
                        {i.status === "APROVADO" || i.status === "PENDENTE_REVISAO" ? (
                          <SubmitButton pendingText="..." formAction={revisarIdeia.bind(null, RETORNO, i.id, "REJEITADO")} className={`${botao} border border-role-3 text-role-3 hover:bg-white/60`}>
                            Rejeitar
                          </SubmitButton>
                        ) : null}
                        {i.status === "APROVADO" || (i.status === "REJEITADO" && !semConteudo) ? (
                          <SubmitButton pendingText="..." formAction={revisarIdeia.bind(null, RETORNO, i.id, "PENDENTE_REVISAO")} className={`${botao} border border-line text-ink hover:border-petrol`}>
                            Deixar pendente
                          </SubmitButton>
                        ) : null}
                        {i.status === "REJEITADO" ? (
                          <details className="w-full basis-full text-right text-[12.5px] sm:w-auto sm:basis-auto">
                            <summary className="cursor-pointer font-semibold text-role-3 hover:underline">Excluir definitivamente</summary>
                            <div className="mt-1.5 rounded-lg border border-role-3/50 bg-white/80 p-2 text-left">
                              <p className="mb-1.5 max-w-[34ch] leading-[1.45] text-ink">Apaga esta ideia do banco, sem como desfazer.</p>
                              <SubmitButton pendingText="Excluindo..." formAction={excluirIdeiaRejeitada.bind(null, RETORNO, i.id)} className={`${botao} bg-role-3 text-paper hover:opacity-90`}>
                                Sim, excluir
                              </SubmitButton>
                            </div>
                          </details>
                        ) : null}
                        {i.status === "REJEITADO" && semConteudo ? (
                          <SubmitButton pendingText="..." formAction={revisarIdeia.bind(null, RETORNO, i.id, "PROPOSTA")} className={`${botao} border border-line text-ink hover:border-petrol`}>
                            Voltar a proposta
                          </SubmitButton>
                        ) : null}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </form>
    </div>
  );
}
