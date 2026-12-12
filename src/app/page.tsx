import { cookies } from "next/headers";
import { AppHeader } from "@/components/app-header";
import { ChamadaDoDia } from "@/components/chamada-do-dia";
import { PresencaMarcada } from "@/components/presenca-marcada";
import { SubmitButton } from "@/components/submit-button";
import { marcarPresencaAction } from "@/app/lista-de-presenca/actions";
import { lerMes } from "@/lib/presenca/calendario";
import { COOKIE_ADIOU_PRESENCA, contextoDaPessoa } from "@/lib/presenca/contexto";
import { diaLocal } from "@/lib/presenca/dias";
import { diasDePresenca, estadoDeHoje } from "@/lib/presenca/servico";
import { PapelIcon } from "@/components/papel-icon";
import { MedalhasDoPlano } from "@/components/medalhas-do-plano";
import { ProgressoPlano, SeloStatusAcao } from "@/components/progresso-plano";
import { db } from "@/lib/db";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { getResumeSlug } from "@/lib/diagnostico/steps";
import { resumoDasAcoes } from "@/lib/plano/acoes";

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireActiveAccess();
  const query = await searchParams;

  // Lista de presença: na primeira abertura do dia, a pessoa passa pela chamada. O dia só conta
  // quando ela responde "Presente"; "Só passei por aqui" entra no app sem contar.
  const hoje = diaLocal(new Date());
  const dias = await diasDePresenca(user.id);
  const presenteHoje = dias.includes(hoje);
  const adiouHoje = (await cookies()).get(COOKIE_ADIOU_PRESENCA)?.value === hoje;

  if (!presenteHoje && !adiouHoje) {
    const contexto = await contextoDaPessoa(user.id);
    return (
      <div className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-20">
        <AppHeader progressLabel="LISTA DE PRESENÇA" />
        <ChamadaDoDia
          contexto={contexto}
          total={dias.length}
          presentes={new Set(dias)}
          hoje={hoje}
          mes={lerMes(typeof query.mes === "string" ? query.mes : undefined, hoje)}
        />
      </div>
    );
  }

  if (presenteHoje && query.presente === "1") {
    const contexto = await contextoDaPessoa(user.id);
    const estado = await estadoDeHoje(user.id, { nome: contexto.nome, proximaAcao: contexto.proximaAcao });
    return (
      <div className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-20">
        <AppHeader progressLabel="LISTA DE PRESENÇA" />
        <PresencaMarcada estado={estado} nome={contexto.nome} />
      </div>
    );
  }

  const [diagnostic, activePlan, dbUser] = await Promise.all([
    db.diagnostic.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" } }),
    db.plan.findFirst({
      where: { userId: user.id, status: "ATIVO" },
      include: { possibility: true, acoes: { orderBy: { sequencia: "asc" }, include: { itens: { select: { feito: true } } } } },
    }),
    db.user.findUnique({ where: { id: user.id }, select: { name: true } }),
  ]);

  // Para onde levar quem ainda não tem um negócio em execução.
  const proximoPasso = !diagnostic
    ? { texto: "Responda o diagnóstico para descobrir os negócios mais adequados à sua experiência, às suas habilidades e ao seu momento de vida.", label: "Começar o diagnóstico", href: "/diagnostico/intencao" }
    : diagnostic.status === "EM_ANDAMENTO"
      ? {
          texto: "Continue o diagnóstico de onde parou: suas respostas estão salvas.",
          label: "Continuar o diagnóstico",
          href: `/diagnostico/${getResumeSlug(diagnostic.intention, diagnostic.answers as Record<string, unknown>)}`,
        }
      : { texto: "Veja os negócios mais adequados para você e comece o que fizer mais sentido.", label: "Ver meus negócios", href: "/planos" };

  const acoes = activePlan?.acoes ?? [];
  const planoNovo = acoes.length > 0 && acoes.some((a) => a.itens.length > 0);
  const resumo = resumoDasAcoes(acoes);
  const proxima = resumo.proxima !== null ? acoes.find((a) => a.sequencia === resumo.proxima) : undefined;

  return (
    <div className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-20">
      <AppHeader progressLabel="PAINEL" />

      <h1 className="mb-6 font-serif text-[clamp(28px,5vw,38px)] leading-[1.15] font-medium tracking-tight text-petrol">
        Olá, {dbUser?.name ?? user.email}.
      </h1>

      {!presenteHoje ? (
        <form
          action={marcarPresencaAction}
          className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-app)] border border-line bg-paper-raised px-4 py-3"
        >
          <p className="text-[13.5px] text-ink-muted">Hoje você ainda não marcou presença.</p>
          <SubmitButton
            pendingText="Registrando..."
            className="rounded-lg border border-petrol px-4 py-1.5 text-[13px] font-semibold text-petrol transition-colors hover:bg-gold-soft"
          >
            Marcar presença de hoje
          </SubmitButton>
        </form>
      ) : null}

      {activePlan && planoNovo ? (
        <>
          <section className="mb-5 rounded-[var(--radius-app)] border border-line bg-paper-raised p-5 shadow-[var(--shadow)]">
            <a href={`/planos/${activePlan.id}`} className="group mb-4 flex items-center gap-3 border-b border-line pb-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gold-soft">
                <PapelIcon papel={activePlan.possibility.papel} className="h-[20px] w-[20px] text-petrol" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-mono text-[10.5px] tracking-[0.06em] text-gold uppercase">Em execução</span>
                <span className="block font-serif text-[20px] leading-tight font-medium tracking-tight text-petrol group-hover:underline">
                  {activePlan.possibility.titulo}
                </span>
              </span>
              <span className="shrink-0 text-[13px] font-semibold text-petrol">Abrir →</span>
            </a>
            <ProgressoPlano acoes={acoes} />
            {acoes.some((a) => a.marco) ? (
              <div className="mt-5 border-t border-line pt-4">
                <MedalhasDoPlano acoes={acoes} />
              </div>
            ) : null}
          </section>

          {proxima ? (
            <section className="mb-5 rounded-[var(--radius-app)] border border-gold bg-gold-soft p-5">
              <p className="mb-1 font-mono text-[10.5px] tracking-[0.06em] text-gold uppercase">
                {proxima.status === "EM_ANDAMENTO" ? "Continue de onde parou" : "Sua próxima ação"}
              </p>
              <div className="mb-1.5 flex flex-wrap items-center gap-2.5">
                <h2 className="font-serif text-[20px] font-medium tracking-tight text-ink">
                  {proxima.sequencia}. {proxima.nome}
                </h2>
                <SeloStatusAcao status={proxima.status} />
              </div>
              <p className="mb-3 text-[14px] leading-[1.55] text-ink-muted">{proxima.objetivo}</p>
              <a
                href={`/planos/${activePlan.id}/acoes/${proxima.id}`}
                className="inline-block rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90"
              >
                {proxima.status === "EM_ANDAMENTO" ? "Continuar esta ação →" : "Começar esta ação →"}
              </a>
            </section>
          ) : (
            <section className="mb-5 rounded-[var(--radius-app)] border border-line bg-paper-raised p-5">
              <p className="mb-1 font-mono text-[10.5px] tracking-[0.06em] text-gold uppercase">Negócio concluído</p>
              <p className="text-[14.5px] leading-[1.55] text-ink">
                Você concluiu todas as ações deste negócio. Veja o resultado, avalie o que aprendeu e decida o próximo
                passo.
              </p>
            </section>
          )}

          <p className="text-[13px] text-ink-muted">
            <a href="/planos" className="font-semibold text-petrol hover:underline">
              Ver os meus negócios →
            </a>
          </p>
        </>
      ) : (
        <section className="rounded-[var(--radius-app)] border border-gold bg-gold-soft p-5">
          <p className="mb-1 font-mono text-[10.5px] tracking-[0.06em] text-gold uppercase">Seu próximo passo</p>
          <p className="mb-3 text-[14.5px] leading-[1.55] text-ink">{proximoPasso.texto}</p>
          <a
            href={proximoPasso.href}
            className="inline-block rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90"
          >
            {proximoPasso.label} →
          </a>
        </section>
      )}
    </div>
  );
}
