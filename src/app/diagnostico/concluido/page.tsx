import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AbasDeNegocios } from "@/components/abas-de-negocios";
import { AppHeader } from "@/components/app-header";
import { FaixaDaJornada } from "@/components/faixa-da-jornada";
import { db } from "@/lib/db";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { SHARED_STEPS, getResumeSlug } from "@/lib/diagnostico/steps";
import { CarregandoRevisao, RevisaoDoDiagnostico } from "./revisao-do-diagnostico";

// maxDuration tem que ficar aqui (na page), não no arquivo "use server" —
// um arquivo "use server" só pode exportar funções async. Isto rege o
// tempo do Server Action chamado nesta página, que por sua vez rege o
// after() disparado dentro dele: gerador → auditor → até 2 regenerações
// já mediu até ~8min no pior caso real.
export const maxDuration = 300;

export default async function DiagnosticoConcluidoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const error = typeof query.error === "string" ? query.error : undefined;

  const user = await requireActiveAccess();
  const diagnostic = await db.diagnostic.findFirst({
    where: { userId: user.id, status: "CONCLUIDO" },
    orderBy: { createdAt: "desc" },
  });

  // Sem diagnóstico concluído ainda (pode não existir nenhum, ou existir um
  // em andamento) — mostra recado + CTA certo em vez de redirecionar em
  // silêncio pra "/", já que agora "Possibilidades" é um item fixo do menu
  // e precisa sempre levar a algum lugar que faça sentido.
  if (!diagnostic) {
    const anyDiagnostic = await db.diagnostic.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    });
    const cta = !anyDiagnostic
      ? { label: "Começar diagnóstico", href: `/diagnostico/${SHARED_STEPS[0].slug}` }
      : {
          label: "Continuar diagnóstico",
          href: `/diagnostico/${getResumeSlug(anyDiagnostic.intention, anyDiagnostic.rotaProfissional, anyDiagnostic.answers as Record<string, unknown>)}`,
        };
    return (
      <div className="mx-auto w-full max-w-[680px] flex-1 px-5 pb-20">
        <AppHeader progressLabel="NEGÓCIOS" />
        <AbasDeNegocios atual="feitos" pago />
        <section className="rounded-[var(--radius-app)] border border-gold bg-gold-soft p-6">
          <span className="mb-3 inline-block rounded-full bg-badge-bg px-2.5 py-[5px] font-mono text-[11px] tracking-[0.12em] text-badge-text uppercase">
            {anyDiagnostic ? "Diagnóstico em andamento" : "Falta só o diagnóstico"}
          </span>
          <h1 className="mb-3 font-serif text-[clamp(24px,5vw,30px)] leading-[1.2] font-medium tracking-tight text-petrol">
            Receba 5 negócios feitos para você.
          </h1>
          <p className="mb-5 max-w-[52ch] text-[15px] leading-[1.6] text-ink">
            Você responde cerca de 25 perguntas sobre o que já fez, o que sabe e o que quer. Com isso, criamos cinco
            negócios pensados para o seu caso, e de qualquer um deles você cria o seu plano de execução. Dá para parar e
            continuar depois: tudo fica salvo.
          </p>
          <a
            href={cta.href}
            className="inline-block rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90"
          >
            {cta.label} →
          </a>
        </section>
        <p className="mt-5 text-[14px] leading-[1.55] text-ink-muted">
          Prefere começar agora? Veja as{" "}
          <a href="/negocios" className="font-semibold text-petrol hover:underline">
            ideias prontas
          </a>{" "}
          e crie um plano de uma delas, sem esperar o diagnóstico.
        </p>
      </div>
    );
  }

  // Já existe uma rodada de possibilidades pra este diagnóstico — manda
  // direto pra ela em vez de reoferecer "gerar minhas 5 possibilidades",
  // que criaria uma rodada duplicada sem a pessoa perceber.
  const latestRound = await db.generationRound.findFirst({
    where: { diagnosticId: diagnostic.id },
    orderBy: { roundNumber: "desc" },
  });
  if (latestRound) redirect(`/diagnostico/possibilidades/${latestRound.id}`);

  return (
    <div className="mx-auto w-full max-w-[680px] flex-1 px-5 pb-20">
      <AppHeader progressLabel="DIAGNÓSTICO CONCLUÍDO" />
      <FaixaDaJornada atual="diagnostico" />
      <div>
        <span className="mb-[18px] inline-block rounded-full bg-badge-bg px-2.5 py-[5px] font-mono text-[11px] tracking-[0.12em] text-badge-text uppercase">
          Diagnóstico concluído
        </span>
        <h1 className="mb-3.5 font-serif text-[clamp(26px,5vw,34px)] leading-[1.15] font-medium tracking-tight text-petrol">
          Suas respostas foram salvas.
        </h1>
        <p className="mb-7 max-w-[52ch] text-[15.5px] text-ink-muted">
          Antes de gerar seus cinco negócios, confira como entendemos o que você contou. Se algo estiver diferente do
          que você quis dizer, corrija agora: leva um minuto.
        </p>
        {error ? (
          <p className="mb-5 max-w-[46ch] text-[14px] text-role-3">{error}</p>
        ) : null}
        <Suspense fallback={<CarregandoRevisao />}>
          <RevisaoDoDiagnostico diagnostic={diagnostic} />
        </Suspense>
      </div>
    </div>
  );
}
