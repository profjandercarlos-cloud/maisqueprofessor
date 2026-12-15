import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { FaixaDaJornada } from "@/components/faixa-da-jornada";
import { SeloStatusAcao } from "@/components/progresso-plano";
import { RegistroDaAcao } from "@/components/registro-da-acao";
import { db } from "@/lib/db";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { lerOrientacoes } from "@/lib/plano/acoes";
import { acoesDaMeta, estadoDaMeta, lerCampos, lerRegistros, lerTrilha, type Meta } from "@/lib/plano/metas";

export default async function AcaoPage({ params }: { params: Promise<{ planId: string; acaoId: string }> }) {
  const { planId, acaoId } = await params;
  const user = await requireActiveAccess();

  const plan = await db.plan.findUnique({
    where: { id: planId },
    include: { possibility: { select: { titulo: true } }, acoes: { orderBy: { sequencia: "asc" } } },
  });
  if (!plan || plan.userId !== user.id) notFound();
  const acao = plan.acoes.find((a) => a.id === acaoId);
  if (!acao || !acao.meta) notFound();

  const meta = acao.meta as Meta;
  const trilha = lerTrilha(plan.trilha);
  const estado = estadoDaMeta(plan.acoes, trilha, meta);
  const daMeta = acoesDaMeta(plan.acoes, trilha, meta);
  const indice = daMeta.findIndex((a) => a.id === acao.id);
  const aberta = (estado === "ABERTA" || estado === "CONCLUIDA") && indice >= 0;
  const anterior = indice > 0 ? daMeta[indice - 1] : null;
  const proxima = indice >= 0 && indice < daMeta.length - 1 ? daMeta[indice + 1] : null;
  const orientacoes = lerOrientacoes(acao.orientacoes);

  return (
    <div className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-20">
      <AppHeader progressLabel="PLANO DE AÇÕES" />
      <FaixaDaJornada atual="execucao" />

      <a href={`/planos/${plan.id}`} className="mb-4 inline-block text-[13px] font-semibold text-petrol hover:underline">
        ← Voltar ao plano: {plan.possibility.titulo}
      </a>

      <div className="mb-5">
        <div className="mb-2 flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-[11px] tracking-[0.1em] text-ink-muted uppercase">
            Meta {meta}
            {indice >= 0 ? ` · ação ${indice + 1} de ${daMeta.length}` : ""}
          </span>
          <SeloStatusAcao status={acao.status} />
        </div>
        <h1 className="mb-2 font-serif text-[clamp(25px,5vw,32px)] leading-[1.15] font-medium tracking-tight text-petrol">
          {acao.nome}
        </h1>
        <p className="text-[15.5px] leading-[1.55] text-ink">{acao.objetivo}</p>
      </div>

      <div className="flex flex-col gap-3.5">
        {orientacoes ? (
          <section className="rounded-[var(--radius-app)] border border-line bg-paper-raised p-5">
            <h2 className="mb-3 font-serif text-[17px] font-medium tracking-tight text-petrol">Como fazer</h2>
            <ul className="mb-4 flex list-disc flex-col gap-1.5 pl-5 marker:text-gold">
              {orientacoes.como.map((t, i) => (
                <li key={i} className="text-[14.5px] leading-[1.6] text-ink">
                  {t}
                </li>
              ))}
            </ul>
            <p className="text-[14px] leading-[1.6] text-ink">
              <span className="font-semibold text-petrol">Ajuda a descobrir:</span> {orientacoes.descobre}
            </p>
            <p className="mt-1 text-[13px] text-ink-muted">No curso Primeiro Movimento: aula {orientacoes.aula}.</p>
          </section>
        ) : null}

        <section className="rounded-[var(--radius-app)] border border-gold bg-gold-soft p-5">
          <p className="mb-1 font-mono text-[10.5px] tracking-[0.06em] text-gold uppercase">Concluída quando</p>
          <p className="text-[14.5px] leading-[1.6] text-ink">{acao.escopoMinimo}</p>
        </section>

        <section className="rounded-[var(--radius-app)] border border-line bg-paper-raised p-5">
          <h2 className="mb-3 font-serif text-[17px] font-medium tracking-tight text-petrol">Seus registros</h2>
          {aberta ? (
            <RegistroDaAcao
              key={acao.id}
              planId={plan.id}
              acaoId={acao.id}
              campos={lerCampos(acao.campos)}
              registros={lerRegistros(acao.registros)}
              concluida={acao.status === "CONCLUIDA"}
            />
          ) : (
            <p className="text-[14px] leading-[1.6] text-ink-muted">
              {estado === "BLOQUEADA"
                ? `Esta ação abre quando a meta ${meta - 1} estiver concluída.`
                : "Volte ao plano e diga o que aconteceu, para abrir as ações do seu caminho."}
            </p>
          )}
        </section>
      </div>

      <nav className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        {anterior ? (
          <a href={`/planos/${plan.id}/acoes/${anterior.id}`} className="text-[13.5px] font-semibold text-petrol hover:underline">
            ← {anterior.nome}
          </a>
        ) : (
          <span />
        )}
        {proxima ? (
          <a href={`/planos/${plan.id}/acoes/${proxima.id}`} className="text-[13.5px] font-semibold text-petrol hover:underline">
            {proxima.nome} →
          </a>
        ) : (
          <a href={`/planos/${plan.id}`} className="text-[13.5px] font-semibold text-petrol hover:underline">
            Voltar ao plano →
          </a>
        )}
      </nav>
    </div>
  );
}
