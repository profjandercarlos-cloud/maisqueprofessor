import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { SubmitButton } from "@/components/submit-button";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { impactoDosFiltros, lerCondicoes } from "@/lib/rodadas/candidatos";
import { carregarCatalogoAprovado } from "@/lib/rodadas/executar-catalogo";
import { carregarFluxo } from "@/lib/rodadas/fluxo";
import { GRUPOS_DE_MOTIVOS, MOTIVOS_DE_DISPENSA } from "@/lib/rodadas/regras";
import { trocarIdeias } from "../actions";

// A escolha das novas ideias roda depois da resposta (after) e pode levar um tempo.
export const maxDuration = 300;

export default async function TrocarIdeiasPage({ searchParams }: PageProps<"/encontrar/trocar">) {
  const user = await requireActiveAccess();
  const { erro } = await searchParams;
  const fluxo = await carregarFluxo(user.id);
  if (!fluxo.diagnostic || !fluxo.podeTrocar || fluxo.rodadaEmGeracao) redirect("/encontrar");

  // O que mais limitou a escolha: quantas ideias do catálogo cada resposta tirou da lista.
  const catalogo = await carregarCatalogoAprovado();
  const impacto = impactoDosFiltros(catalogo, lerCondicoes(fluxo.diagnostic.answers as Record<string, unknown>)).slice(0, 3);

  return (
    <div className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-20">
      <AppHeader progressLabel="TROCAR IDEIAS" />
      <a href="/encontrar" className="mb-4 inline-block text-[13px] font-semibold text-petrol hover:underline">
        ← Voltar às minhas ideias
      </a>
      <h1 className="mb-2 font-serif text-2xl font-medium tracking-tight text-petrol">Manter ou trocar ideias</h1>
      <p className="mb-6 max-w-[60ch] text-[14.5px] leading-[1.6] text-ink-muted">
        Você pode trocar as ideias que não servem, <strong className="font-semibold text-ink">uma única vez</strong>. As que você
        não marcar continuam. Só as marcadas são escolhidas de novo, e nenhuma ideia que você já viu volta.
      </p>

      {typeof erro === "string" && erro ? (
        <p className="mb-5 rounded-lg border border-role-3/40 bg-role-3/10 px-4 py-3 text-[13.5px] text-ink">{erro}</p>
      ) : null}

      <section className="mb-6 rounded-[var(--radius-app)] border border-line bg-paper-raised p-5">
        <h2 className="mb-2 font-serif text-[18px] font-medium tracking-tight text-petrol">1. Quer corrigir alguma resposta?</h2>
        {impacto.length > 0 ? (
          <>
            <p className="mb-2 text-[14px] leading-[1.55] text-ink">O que mais limitou as suas ideias:</p>
            <ul className="mb-3 flex list-disc flex-col gap-1 pl-5 text-[14px] text-ink marker:text-gold">
              {impacto.map((i) => (
                <li key={i.id}>
                  {i.rotulo}: tirou {i.elimina} ideias do banco
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <p className="mb-3 text-[14px] leading-[1.55] text-ink-muted">
          Se alguma resposta não reflete mais o que você quer, corrija agora. As ideias novas vão considerar a resposta corrigida.
        </p>
        <a
          href="/diagnostico/concluido"
          className="inline-block rounded-lg border border-petrol px-4 py-2 text-[13px] font-semibold text-petrol transition-colors hover:bg-gold-soft"
        >
          Corrigir minhas respostas →
        </a>
      </section>

      <form action={trocarIdeias} className="flex flex-col gap-4">
        <h2 className="font-serif text-[18px] font-medium tracking-tight text-petrol">2. Quais ideias você quer trocar?</h2>
        {fluxo.visiveis.map((n) => {
          const comPlano = n.plan !== null;
          return (
            <fieldset key={n.id} className="rounded-[var(--radius-app)] border border-line bg-paper-raised p-4">
              <legend className="sr-only">{n.titulo}</legend>
              <p className="mb-1 font-serif text-[17px] font-medium text-petrol">{n.titulo}</p>
              {comPlano ? (
                <p className="text-[13px] text-ink-muted">Esta ideia já tem plano e não pode ser trocada.</p>
              ) : (
                <>
                  <label className="mb-2 flex items-center gap-2.5 text-[14px] font-semibold text-ink">
                    <input type="checkbox" name="trocar" value={n.id} className="accent-[var(--petrol)]" />
                    Quero trocar esta ideia
                  </label>
                  <details className="rounded-lg border border-line bg-paper p-3">
                    <summary className="cursor-pointer text-[13px] font-semibold text-petrol">
                      Por que trocar? (obrigatório para as marcadas)
                    </summary>
                    <div className="mt-3 flex flex-col gap-3">
                      {GRUPOS_DE_MOTIVOS.map((grupo) => (
                        <div key={grupo} className="flex flex-col gap-1.5">
                          <p className="font-mono text-[10.5px] tracking-[0.06em] text-gold uppercase">{grupo}</p>
                          {MOTIVOS_DE_DISPENSA.filter((m) => m.grupo === grupo).map((m) => (
                            <label key={m.value} className="flex items-start gap-2.5 text-[13.5px] text-ink">
                              <input type="checkbox" name={`motivo_${n.id}`} value={m.value} className="mt-[3px] accent-[var(--petrol)]" />
                              <span>{m.label}</span>
                            </label>
                          ))}
                        </div>
                      ))}
                      <label className="flex flex-col gap-1 text-[13px] text-ink-muted">
                        Se marcou &quot;Outro motivo&quot;, conte qual (opcional)
                        <input
                          name={`texto_${n.id}`}
                          maxLength={200}
                          className="rounded-md border border-line bg-paper-raised px-3 py-2 text-[13.5px] text-ink"
                        />
                      </label>
                    </div>
                  </details>
                </>
              )}
            </fieldset>
          );
        })}
        <SubmitButton
          pendingText="Escolhendo as novas ideias..."
          className="self-start rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90"
        >
          Trocar as ideias marcadas →
        </SubmitButton>
        <p className="text-[12.5px] text-ink-muted">A troca só pode ser feita uma vez.</p>
      </form>
    </div>
  );
}
