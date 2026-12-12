import { notFound, redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { StepFields } from "@/components/wizard-step-fields";
import { SubmitButton } from "@/components/submit-button";
import { StepErrorBanner } from "@/components/step-error-banner";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { ExemploDeRespostaBox } from "@/components/exemplo-de-resposta";
import { FaixaDaJornada } from "@/components/faixa-da-jornada";
import { IntroDoDiagnostico } from "@/components/intro-do-diagnostico";
import {
  getDiagnosticoParaBlocoB,
  getDiagnosticoParaRevisao,
  getOrCreateActiveDiagnostic,
} from "@/lib/diagnostico/get-active-diagnostic";
import { EXEMPLOS_DE_RESPOSTA } from "@/lib/diagnostico/exemplos";
import { deepGet } from "@/lib/wizard/deep-set";
import { otherDetailPath } from "@/lib/wizard/step-types";
import { blocoDaPergunta, getPrevSlug, getStepBySlug, getStepIndex, getTotalSteps } from "@/lib/diagnostico/steps";
import { saveStep } from "./actions";

export default async function DiagnosticStepPage({
  params,
  searchParams,
}: PageProps<"/diagnostico/[slug]">) {
  const { slug } = await params;
  const query = await searchParams;
  const error = typeof query.error === "string" ? query.error : undefined;

  const user = await requireActiveAccess();

  const bloco = blocoDaPergunta(slug);
  if (!bloco) notFound();

  // Modo conferência: vem de /diagnostico/concluido para corrigir uma resposta antes de gerar os negócios.
  const revisao = bloco === "A" && query.revisao === "1";
  // O Bloco B vem depois do diagnóstico concluído (criação livre); o A é o diagnóstico em si.
  const diagnostic =
    bloco === "B"
      ? await getDiagnosticoParaBlocoB(user.id)
      : revisao
        ? await getDiagnosticoParaRevisao(user.id)
        : await getOrCreateActiveDiagnostic(user.id);
  if (!diagnostic) redirect(bloco === "B" ? "/" : "/diagnostico/concluido");

  const step = getStepBySlug(slug);
  if (!step) notFound();
  if (revisao && step.type === "intention") redirect("/diagnostico/concluido");
  const exemplo = EXEMPLOS_DE_RESPOSTA[slug];

  const answers = diagnostic.answers as Record<string, unknown>;
  const currentValue = step.type === "intention" ? diagnostic.intention : deepGet(answers, step.path);
  const otherDetailValue =
    (step.type === "single-select" || step.type === "multi-select") && step.allowOther
      ? deepGet(answers, otherDetailPath(step.path))
      : undefined;

  const index = getStepIndex(slug, bloco);
  const totalSteps = getTotalSteps(bloco);
  const prevSlug = getPrevSlug(slug, bloco);
  const progressPct = Math.round(((index + 1) / totalSteps) * 100);
  const action = saveStep.bind(null, slug);

  // Primeira vez no diagnóstico: antes da pergunta 1, mostra como o app funciona.
  const primeiraVez =
    bloco === "A" &&
    slug === "intencao" &&
    !revisao &&
    query.comecar !== "1" &&
    diagnostic.intention === "NAO_SEI" &&
    Object.keys(answers).length === 0;
  if (primeiraVez) {
    return (
      <div className="mx-auto w-full max-w-[680px] flex-1 px-5 pb-20">
        <AppHeader progressLabel="DIAGNÓSTICO" />
        <IntroDoDiagnostico comecarHref="/diagnostico/intencao?comecar=1" />
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[680px] flex-1 px-5 pb-20">
      <AppHeader
        progressLabel={
          revisao ? "REVISANDO UMA RESPOSTA" : `${bloco === "B" ? "PERGUNTAS EXTRAS" : "PERGUNTA"} ${index + 1}/${totalSteps}`
        }
      />

      <FaixaDaJornada atual="diagnostico" />

      {revisao ? null : (
        <div className="mb-8 h-1 w-full overflow-hidden rounded-full bg-line">
          <div
            className="h-full rounded-full bg-gold transition-[width] duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      <form action={action} className={`flex flex-col gap-6 ${revisao ? "mt-8" : ""}`}>
        {revisao ? <input type="hidden" name="revisao" value="1" /> : null}
        <div>
          <h1 className="mb-2 font-serif text-2xl leading-snug font-medium tracking-tight text-petrol md:text-[27px]">
            {step.question}
            {"optional" in step && step.optional ? (
              <span className="ml-2 align-middle font-sans text-[13px] font-normal text-ink-muted">
                (opcional)
              </span>
            ) : null}
          </h1>
          {"helper" in step && step.helper ? (
            <p className="text-[14.5px] text-ink-muted">{step.helper}</p>
          ) : null}
        </div>

        {exemplo ? <ExemploDeRespostaBox exemplo={exemplo} /> : null}

        <StepFields step={step} currentValue={currentValue} otherDetailValue={otherDetailValue} />

        {error ? <StepErrorBanner error={error} /> : null}

        <div className="flex items-center justify-between gap-4 pt-2">
          <a
            href={revisao ? "/diagnostico/concluido" : prevSlug ? `/diagnostico/${prevSlug}` : bloco === "B" ? "/planos" : "/"}
            className="text-sm font-medium text-ink-muted hover:text-ink"
          >
            ← {revisao ? "Voltar para a conferência" : "Voltar"}
          </a>
          <SubmitButton
            pendingText="Salvando..."
            className="rounded-lg bg-gold px-6 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90"
          >
            {revisao ? "Salvar e voltar" : "Continuar"}
          </SubmitButton>
        </div>
      </form>
    </div>
  );
}
