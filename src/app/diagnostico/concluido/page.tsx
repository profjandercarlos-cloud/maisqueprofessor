import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { FaixaDaJornada } from "@/components/faixa-da-jornada";
import { db } from "@/lib/db";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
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

  // Sem diagnóstico concluído ainda: a tela "Encontrar meu negócio" convida a começar ou continuar.
  if (!diagnostic) redirect("/encontrar");

  // Já existe uma rodada de negócios para este diagnóstico: eles ficam em "Encontrar meu negócio".
  // Reoferecer a geração criaria uma rodada duplicada sem a pessoa perceber.
  const latestRound = await db.generationRound.findFirst({
    where: { diagnosticId: diagnostic.id },
    orderBy: { roundNumber: "desc" },
  });
  if (latestRound) redirect("/encontrar");

  return (
    <div className="mx-auto w-full max-w-[680px] flex-1 px-5 pb-20">
      <AppHeader progressLabel="DIAGNÓSTICO CONCLUÍDO" />
      <FaixaDaJornada atual="diagnostico" />
      <a
        href="/diagnostico/publicos-acessiveis?revisao=1"
        className="mb-5 inline-block text-[13px] font-semibold text-petrol hover:underline"
      >
        ← Voltar à última pergunta
      </a>
      <div>
        <span className="mb-[18px] inline-block rounded-full bg-badge-bg px-2.5 py-[5px] font-mono text-[11px] tracking-[0.12em] text-badge-text uppercase">
          Diagnóstico concluído
        </span>
        <h1 className="mb-3.5 font-serif text-[clamp(26px,5vw,34px)] leading-[1.15] font-medium tracking-tight text-petrol">
          Suas respostas foram salvas.
        </h1>
        <p className="mb-7 max-w-[52ch] text-[15.5px] text-ink-muted">
          Antes de mostrar as ideias de negócio mais adequadas para você, confira como entendemos o que você contou. Se algo estiver diferente do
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
