import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { FaixaDaJornada } from "@/components/faixa-da-jornada";
import { db } from "@/lib/db";
import { getSteps } from "@/lib/diagnostico/steps";
import { trocaDisponivel } from "@/lib/rodadas/regras";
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
  const rodadas = await db.generationRound.findMany({
    where: { diagnosticId: diagnostic.id },
    select: { roundNumber: true, tipo: true, status: true },
  });
  if (rodadas.length > 0) {
    // A única exceção: a pessoa vai trocar ideias e pode corrigir as respostas antes.
    if (!trocaDisponivel(rodadas)) redirect("/encontrar");
    return (
      <div className="mx-auto w-full max-w-[680px] flex-1 px-5 pb-20">
        <AppHeader progressLabel="CORRIGIR RESPOSTAS" />
        <a href="/encontrar/trocar" className="mb-5 inline-block text-[13px] font-semibold text-petrol hover:underline">
          ← Voltar para trocar ideias
        </a>
        <h1 className="mb-3 font-serif text-[clamp(24px,5vw,30px)] leading-[1.15] font-medium tracking-tight text-petrol">
          Corrigir minhas respostas
        </h1>
        <p className="mb-6 max-w-[54ch] text-[15px] leading-[1.6] text-ink-muted">
          Escolha a pergunta que quer corrigir. As ideias novas vão considerar a resposta corrigida. As ideias que você manteve não mudam.
        </p>
        <ul className="mb-7 flex flex-col gap-2">
          {getSteps().map((s) => (
            <li key={s.slug}>
              <a href={`/diagnostico/${s.slug}?revisao=1`} className="text-[14px] leading-[1.5] text-ink hover:underline">
                {s.question}
              </a>
            </li>
          ))}
        </ul>
        <a
          href="/encontrar/trocar"
          className="inline-block rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90"
        >
          Voltar e escolher as ideias a trocar →
        </a>
      </div>
    );
  }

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
