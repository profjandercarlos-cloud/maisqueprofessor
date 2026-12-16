import { notFound } from "next/navigation";
import { z } from "zod";
import { AppHeader } from "@/components/app-header";
import { FaixaDaJornada } from "@/components/faixa-da-jornada";
import { MedalhasDoPlano } from "@/components/medalhas-do-plano";
import { ProgressoPlano, SeloStatusAcao } from "@/components/progresso-plano";
import { db } from "@/lib/db";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { getStepBySlug } from "@/lib/diagnostico/steps";
import { INVESTIMENTO_LABELS } from "@/lib/plano/investimento-labels";
import {
  ESCOLHAS,
  MEDALHAS_DAS_METAS,
  METAS,
  NOMES_DAS_METAS,
  acoesDaMeta,
  estadoDaMeta,
  lerRegistros,
  lerTrilha,
  proximoPasso,
  type Meta,
} from "@/lib/plano/metas";
import { prazoPorExtenso } from "@/lib/plano/prazos";
import { deepGet } from "@/lib/wizard/deep-set";
import { definirPrazo, escolherCaminho } from "../actions";

const relatorioSchema = z.object({
  versao: z.literal("metas_v1"),
  resumo: z.object({ por_que_esse_plano: z.string(), versao_pequena: z.string(), objetivo_geral: z.string() }),
  meta1: z.object({ pergunta: z.string(), suposicao: z.string() }),
});

const botaoPrincipal =
  "inline-block rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90";
const botaoSimples =
  "rounded-lg border border-petrol px-4 py-2 text-[13px] font-semibold text-petrol transition-colors hover:bg-gold-soft";
const cartao = "rounded-[var(--radius-app)] border border-line bg-paper-raised p-5";

function EscolhaDoCaminho({ planId, meta, atual }: { planId: string; meta: 2 | 3; atual?: string }) {
  return (
    <form action={escolherCaminho.bind(null, planId, meta)}>
      <fieldset>
        <legend className="mb-2 text-[14.5px] font-semibold text-petrol">{ESCOLHAS[meta].pergunta}</legend>
        <div className="mb-3 flex flex-col gap-2">
          {ESCOLHAS[meta].opcoes.map((o) => (
            <label key={o.valor} className="flex items-start gap-2.5 text-[14.5px] leading-[1.5] text-ink">
              <input type="radio" name="caminho" value={o.valor} required defaultChecked={o.valor === atual} className="mt-1" />
              {o.rotulo}
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" className={botaoSimples}>
        {atual ? "Trocar de caminho" : "Ver as ações deste caminho"}
      </button>
    </form>
  );
}

export default async function PlanPage({
  params,
  searchParams,
}: {
  params: Promise<{ planId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { planId } = await params;
  const novo = (await searchParams).novo;
  const planoNovo = novo === "1" || novo === "pausado";
  const user = await requireActiveAccess();

  const plan = await db.plan.findUnique({
    where: { id: planId },
    include: {
      possibility: { select: { titulo: true, round: { select: { diagnostic: { select: { answers: true } } } } } },
      acoes: { orderBy: { sequencia: "asc" } },
    },
  });
  if (!plan || plan.userId !== user.id) notFound();
  const relatorio = relatorioSchema.safeParse(plan.relatorio);
  if (!relatorio.success) notFound();

  const trilha = lerTrilha(plan.trilha);
  const passo = proximoPasso(plan.acoes, trilha);
  const respostas = plan.possibility.round?.diagnostic.answers as Record<string, unknown> | undefined;
  const horasStep = getStepBySlug("horas-por-semana");
  const horas =
    respostas && horasStep?.type === "single-select"
      ? horasStep.options.find((o) => o.value === deepGet(respostas, horasStep.path))?.label
      : undefined;

  // O que cada meta concluída deixou: a informação sobre a suposição e a decisão, separadas da conclusão.
  const resultado = (meta: Meta) => {
    const avaliacao = acoesDaMeta(plan.acoes, trilha, meta).at(-1);
    return lerRegistros(avaliacao?.registros);
  };

  return (
    <div className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-20">
      <AppHeader progressLabel="CRIAR MINHA RENDA" />
      <FaixaDaJornada atual="execucao" />

      <a href="/planos" className="mb-4 inline-block text-[13px] font-semibold text-petrol hover:underline">
        ← Meu Plano de Ações
      </a>

      {planoNovo ? (
        <p className="mb-5 rounded-lg bg-gold-soft px-4 py-3 text-[13.5px] leading-[1.55] text-ink">
          <span className="font-semibold">Seu plano está pronto.</span>{" "}
          {novo === "pausado"
            ? "Ele ficou pausado, porque você já tem outro plano em execução. Para fazer deste o ativo, use \"Tornar este o plano em execução\" em Meu Plano de Ações."
            : "São três metas. Comece pela primeira."}
        </p>
      ) : null}

      <p className="mb-1.5 font-mono text-[11px] tracking-[0.08em] text-gold uppercase">Plano de ações</p>
      <h1 className="mb-4 font-serif text-[clamp(26px,5vw,34px)] leading-[1.15] font-medium tracking-tight text-petrol">
        {plan.possibility.titulo}
      </h1>

      <dl className={`${cartao} mb-5 flex flex-col gap-3 text-[14.5px] leading-[1.6] text-ink`}>
        <div>
          <dt className="font-semibold text-petrol">Por que este plano</dt>
          <dd>{relatorio.data.resumo.por_que_esse_plano}</dd>
        </div>
        <div>
          <dt className="font-semibold text-petrol">Como começar pequeno</dt>
          <dd>{relatorio.data.resumo.versao_pequena}</dd>
        </div>
        <div>
          <dt className="font-semibold text-petrol">O que a primeira experiência quer descobrir</dt>
          <dd>{relatorio.data.resumo.objetivo_geral}</dd>
        </div>
        <div>
          <dt className="font-semibold text-petrol">Seus limites</dt>
          <dd>
            {horas ? `${horas} por semana. ` : ""}Investimento: {INVESTIMENTO_LABELS[plan.investimentoFaixa]}. Pare ou
            reveja quando a tentativa passar do seu tempo, exigir dinheiro ou pedir algo que você não sabe fazer.
          </dd>
        </div>
      </dl>

      <section className={`${cartao} mb-5 shadow-[var(--shadow)]`}>
        <ProgressoPlano acoes={plan.acoes} trilha={trilha} />
        <div className="mt-5 border-t border-line pt-4">
          <MedalhasDoPlano acoes={plan.acoes} trilha={trilha} />
        </div>
      </section>

      <section className="mb-6 rounded-[var(--radius-app)] border border-gold bg-gold-soft p-5">
        <p className="mb-1 font-mono text-[10.5px] tracking-[0.06em] text-gold uppercase">
          {passo.tipo === "fim" ? "Plano concluído" : "Seu próximo passo"}
        </p>
        {passo.tipo === "acao" ? (
          <>
            <h2 className="mb-3 font-serif text-[20px] font-medium tracking-tight text-ink">{passo.acao.nome}</h2>
            <a href={`/planos/${plan.id}/acoes/${passo.acao.id}`} className={botaoPrincipal}>
              Abrir esta ação →
            </a>
          </>
        ) : passo.tipo === "escolher" ? (
          <>
            <h2 className="mb-3 font-serif text-[20px] font-medium tracking-tight text-ink">
              Diga o que aconteceu para abrir a meta {passo.meta}
            </h2>
            <a href={`#meta-${passo.meta}`} className={botaoPrincipal}>
              Escolher →
            </a>
          </>
        ) : (
          <p className="text-[14.5px] leading-[1.6] text-ink">
            Você realizou e avaliou as três experiências. Agora decida: continuar com este negócio, ajustar a oferta ou
            criar o plano de outro.
          </p>
        )}
      </section>

      <div className="flex flex-col gap-4">
        {METAS.map((meta) => {
          const estado = estadoDaMeta(plan.acoes, trilha, meta);
          const acoes = acoesDaMeta(plan.acoes, trilha, meta);
          const prazo = trilha.prazos[String(meta)];
          const r = estado === "CONCLUIDA" ? resultado(meta) : null;
          const caminho = trilha.caminhos[String(meta)];
          return (
            <section key={meta} id={`meta-${meta}`} className={`${cartao} scroll-mt-4`}>
              <p className="mb-1 font-mono text-[10.5px] tracking-[0.06em] text-gold uppercase">
                Meta {meta}
                {estado === "CONCLUIDA" ? ` · concluída · medalha: ${MEDALHAS_DAS_METAS[meta]}` : ""}
              </p>
              <h2 className="mb-2 font-serif text-[19px] font-medium tracking-tight text-petrol">{NOMES_DAS_METAS[meta]}</h2>

              {meta === 1 ? (
                <p className="mb-3 text-[14px] leading-[1.55] text-ink-muted">
                  <span className="font-semibold text-ink">Pergunta:</span> {relatorio.data.meta1.pergunta}
                  <br />
                  <span className="font-semibold text-ink">O que você acredita e precisa verificar:</span>{" "}
                  {relatorio.data.meta1.suposicao}
                </p>
              ) : null}

              {estado === "BLOQUEADA" ? (
                <p className="text-[13.5px] text-ink-muted">Abre quando a meta {meta - 1} estiver concluída.</p>
              ) : null}

              {estado === "ESCOLHER" && meta !== 1 ? <EscolhaDoCaminho planId={plan.id} meta={meta} /> : null}

              {estado === "ABERTA" || estado === "CONCLUIDA" ? (
                <>
                  {prazo ? (
                    <form action={definirPrazo.bind(null, plan.id, meta)} className="mb-3 flex flex-wrap items-center gap-2">
                      <label htmlFor={`prazo-${meta}`} className="text-[13px] text-ink-muted">
                        Prazo sugerido ({prazoPorExtenso(prazo)}):
                      </label>
                      <input
                        id={`prazo-${meta}`}
                        type="date"
                        name="prazo"
                        defaultValue={prazo}
                        key={prazo}
                        className="rounded-lg border border-line bg-paper px-2 py-1 text-[13px] text-ink"
                      />
                      <button type="submit" className="text-[13px] font-semibold text-petrol hover:underline">
                        Mudar
                      </button>
                    </form>
                  ) : null}

                  <ol className="flex flex-col gap-2">
                    {acoes.map((a, i) => (
                      <li key={a.id}>
                        <a
                          href={`/planos/${plan.id}/acoes/${a.id}`}
                          className="flex items-center justify-between gap-3 rounded-lg border border-line bg-paper px-3.5 py-3 transition-colors hover:border-petrol"
                        >
                          <span className="text-[14.5px] font-medium text-ink">
                            {i + 1}. {a.nome}
                          </span>
                          <SeloStatusAcao status={a.status} />
                        </a>
                      </li>
                    ))}
                  </ol>

                  {r ? (
                    <ul className="mt-3 flex flex-col gap-1 border-t border-line pt-3 text-[13.5px] leading-[1.55] text-ink">
                      <li>
                        <span className="font-semibold text-petrol">Experiência:</span> realizada e avaliada.
                      </li>
                      <li>
                        <span className="font-semibold text-petrol">Sobre o que você acreditava:</span> {r.classificacao}.{" "}
                        {r.incerto}
                      </li>
                      <li>
                        <span className="font-semibold text-petrol">Decisão:</span> {r.decisao}. {r.proxima}
                      </li>
                    </ul>
                  ) : null}

                  {meta !== 1 && caminho ? (
                    <details className="mt-3">
                      <summary className="cursor-pointer text-[13px] font-semibold text-petrol">
                        Marquei o caminho errado
                      </summary>
                      <div className="mt-3">
                        <EscolhaDoCaminho planId={plan.id} meta={meta} atual={caminho} />
                      </div>
                    </details>
                  ) : null}
                </>
              ) : null}
            </section>
          );
        })}
      </div>
    </div>
  );
}
