import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { SubmitButton } from "@/components/submit-button";
import { iniciarRefino } from "@/app/encontrar/actions";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { getResumeSlug } from "@/lib/diagnostico/steps";
import { carregarFluxo } from "@/lib/rodadas/fluxo";

// A criação livre de negócios pode levar alguns minutos: roda em segundo plano, nas fases da fila.
export const maxDuration = 300;

// Depois das perguntas do refino (Bloco B): confirma antes de gerar as novas opções.
export default async function AprofundadoPage() {
  const user = await requireActiveAccess();
  const fluxo = await carregarFluxo(user.id);

  // Só faz sentido enquanto o refino ainda não foi feito.
  if (!fluxo.diagnostic || !fluxo.podeRefinar) redirect("/encontrar");
  const falta = getResumeSlug(fluxo.diagnostic.intention, fluxo.diagnostic.answers as Record<string, unknown>, "B");
  if (falta !== "concluido") redirect(`/diagnostico/${falta}`);

  return (
    <div className="mx-auto w-full max-w-[680px] flex-1 px-5 pb-20">
      <AppHeader progressLabel="NOVAS OPÇÕES" />
      <span className="mb-[18px] inline-block rounded-full bg-badge-bg px-2.5 py-[5px] font-mono text-[11px] tracking-[0.12em] text-badge-text uppercase">
        Respostas salvas
      </span>
      <h1 className="mb-3.5 font-serif text-[clamp(26px,5vw,34px)] leading-[1.15] font-medium tracking-tight text-petrol">
        Agora conhecemos você ainda melhor.
      </h1>
      <p className="mb-7 max-w-[54ch] text-[15.5px] leading-[1.6] text-ink-muted">
        Com essas respostas a busca fica mais refinada: vamos criar 4 novas ideias de negócio, mais ajustadas ao seu
        perfil e diferentes das que você já viu. Elas entram na mesma comparação. Leva alguns minutos.
      </p>
      <form action={iniciarRefino}>
        <SubmitButton
          pendingText="Preparando..."
          className="rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90"
        >
          Criar minhas 4 novas opções →
        </SubmitButton>
      </form>
    </div>
  );
}
