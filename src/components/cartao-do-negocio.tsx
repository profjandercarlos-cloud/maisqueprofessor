import { PapelIcon } from "@/components/papel-icon";
import { SubmitButton } from "@/components/submit-button";
import { activatePlan } from "@/app/planos/actions";
import { comecarNegocio, dispensarNegocio, guardarNegocio, trocarPorNovo } from "@/app/planos/rodadas-actions";
import type { NegocioDaPessoa } from "@/lib/rodadas/fluxo";
import { numerosDoCartao } from "@/lib/rodadas/numeros-do-cartao";
import { GRUPOS_DE_MOTIVOS, MOTIVOS_DE_DISPENSA } from "@/lib/rodadas/vagas";

const bloco = "mb-1 font-mono text-[10.5px] tracking-[0.06em] text-gold uppercase";
const texto = "text-[14px] leading-[1.6] text-ink";

// Um dos (no máximo 3) negócios da pessoa: o que é, por que combina com ela, o ponto de atenção e
// como começar no caso dela. Os botões dependem do estado: oferecido, guardado ou com plano.
// `trocarPor`: na última busca, os negócios guardados (sem plano) que este novo pode substituir.
// `permitirGuardar`: false quando a pessoa já tem 3 negócios (só resta trocar).
export function CartaoDoNegocio({
  negocio: n,
  trocarPor = [],
  permitirGuardar = true,
}: {
  negocio: NegocioDaPessoa;
  trocarPor?: { id: string; titulo: string }[];
  permitirGuardar?: boolean;
}) {
  const plano = n.plan;
  const numeros = numerosDoCartao(n.ideia);
  const guardado = n.status === "APROVADA";

  const selo = plano
    ? plano.status === "ATIVO"
      ? { texto: "Em execução", classe: "bg-gold text-paper" }
      : { texto: "Plano criado", classe: "bg-gold-soft text-petrol" }
    : guardado
      ? { texto: "Guardado", classe: "bg-gold-soft text-petrol" }
      : null;

  return (
    <article className="rounded-[var(--radius-app)] border border-line bg-paper-raised p-5 shadow-[var(--shadow)]">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {n.destaque ? (
          <span className="rounded-full bg-badge-bg px-2.5 py-[3px] font-mono text-[10.5px] tracking-wide text-badge-text uppercase">
            Melhor combinação
          </span>
        ) : null}
        {selo ? (
          <span className={`rounded-full px-2.5 py-[3px] font-mono text-[10.5px] tracking-wide uppercase ${selo.classe}`}>
            {selo.texto}
          </span>
        ) : null}
      </div>

      <h3 className="mb-2 flex items-center gap-2.5 font-serif text-[21px] leading-tight font-medium tracking-tight text-petrol">
        <PapelIcon papel={n.papel} className="h-[19px] w-[19px] shrink-0 text-petrol" />
        <span>{n.titulo}</span>
      </h3>
      <p className={`mb-4 ${texto}`}>{n.comoFunciona}</p>

      <div className="flex flex-col gap-3.5">
        {n.porQueCombinaComVoce ? (
          <div>
            <p className={bloco}>{n.ideiaId ? "O que você já tem a favor" : "Por que combina com você"}</p>
            <p className={texto}>{n.porQueCombinaComVoce}</p>
          </div>
        ) : null}
        <div>
          <p className={bloco}>Como esse negócio ganha dinheiro</p>
          <p className={texto}>{n.comoGerarReceita}</p>
        </div>

        <div className="rounded-lg border border-line bg-paper p-4">
          <p className={bloco}>Seu começo: um teste, ainda não é a empresa</p>
          <p className={texto}>
            {n.primeiraValidacao} <strong className="font-semibold">Meta: o primeiro cliente pagante.</strong>
          </p>
          {numeros ? (
            <>
              <table className="mt-3 w-full table-fixed border-collapse text-[13px]">
                <thead>
                  <tr className="text-left">
                    <th className="w-[38%] py-1 font-normal" />
                    <th className="w-[28%] py-1 font-semibold text-ink">Seu começo</th>
                    <th className="w-[34%] py-1 font-normal text-ink-muted">Se virar empresa, em 5 anos*</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["Horas por semana", numeros.comeco.horas, numeros.cincoAnos.horas],
                    ["Faturamento por mês", "o 1º cliente", numeros.cincoAnos.faturamento],
                    ["Sobra para você", "a descobrir", numeros.cincoAnos.sobra],
                  ].map(([rotulo, comeco, depois]) => (
                    <tr key={rotulo} className="border-t border-line align-top">
                      <td className="py-1.5 pr-2 text-ink-muted">{rotulo}</td>
                      <td className="py-1.5 pr-2 font-semibold text-ink">{comeco}</td>
                      <td className="py-1.5 text-ink-muted">{depois}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-2 text-[12.5px] text-ink-muted">Investimento para começar: {numeros.comeco.investimento}.</p>
              <p className="mt-1 text-[12px] leading-[1.5] text-ink-muted">
                * Expectativa caso o negócio cresça e vire empresa. É uma simulação, não uma promessa de ganho.
              </p>
            </>
          ) : null}
        </div>

        <div>
          <p className={bloco}>Seus desafios neste negócio</p>
          <p className={texto}>{n.pontoDeAtencao}</p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-line pt-4">
        {plano ? (
          <>
            <a
              href={`/planos/${plano.id}`}
              className="rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90"
            >
              Abrir este negócio →
            </a>
            {plano.status !== "ATIVO" ? (
              <form action={activatePlan.bind(null, plano.id)}>
                <SubmitButton
                  pendingText="Abrindo..."
                  className="rounded-lg border border-petrol px-4 py-2 text-[13px] font-semibold text-petrol transition-colors hover:bg-gold-soft"
                >
                  Tornar este o negócio em execução
                </SubmitButton>
              </form>
            ) : null}
          </>
        ) : (
          <>
            <form action={comecarNegocio.bind(null, n.id)}>
              <SubmitButton
                pendingText="Montando o seu plano... leva de 1 a 2 minutos, não feche esta página"
                className="rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90"
              >
                Começar este negócio →
              </SubmitButton>
            </form>
            {!guardado && permitirGuardar ? (
              <form action={guardarNegocio.bind(null, n.id)}>
                <SubmitButton
                  pendingText="Guardando..."
                  className="rounded-lg border border-petrol px-4 py-2 text-[13px] font-semibold text-petrol transition-colors hover:bg-gold-soft"
                >
                  Gostei, guardar
                </SubmitButton>
              </form>
            ) : null}
            {trocarPor.length > 0 && !guardado ? (
              <details>
                <summary className="cursor-pointer text-[13px] font-semibold text-petrol hover:underline">Trocar por um que guardei</summary>
                <form action={trocarPorNovo.bind(null, n.id)} className="mt-3 flex flex-col gap-2.5 rounded-lg border border-line bg-paper p-4">
                  <p className="text-[13.5px] font-semibold text-ink">Este novo negócio entra no lugar de qual?</p>
                  {trocarPor.map((t, i) => (
                    <label key={t.id} className="flex items-start gap-2.5 text-[13.5px] text-ink">
                      <input type="radio" name="antigo" value={t.id} required={i === 0} className="mt-[3px] accent-[var(--petrol)]" />
                      <span>{t.titulo}</span>
                    </label>
                  ))}
                  <SubmitButton
                    pendingText="Trocando..."
                    className="mt-1 self-start rounded-lg border border-petrol px-4 py-2 text-[13px] font-semibold text-petrol transition-colors hover:bg-gold-soft"
                  >
                    Trocar
                  </SubmitButton>
                </form>
              </details>
            ) : null}
            <details className="group">
              <summary className="cursor-pointer text-[13px] font-semibold text-ink-muted hover:text-ink">Não é para mim</summary>
              <form action={dispensarNegocio.bind(null, n.id)} className="mt-3 flex flex-col gap-2.5 rounded-lg border border-line bg-paper p-4">
                <p className="text-[13.5px] font-semibold text-ink">Por que este negócio não serve? Marque o que se aplica (isso melhora as próximas opções).</p>
                {GRUPOS_DE_MOTIVOS.map((grupo) => (
                  <fieldset key={grupo} className="flex flex-col gap-2">
                    <legend className="mb-1.5 font-mono text-[10.5px] tracking-[0.06em] text-gold uppercase">{grupo}</legend>
                    {MOTIVOS_DE_DISPENSA.filter((m) => m.grupo === grupo).map((m) => (
                      <label key={m.value} className="flex items-start gap-2.5 text-[13.5px] text-ink">
                        <input type="checkbox" name="motivo" value={m.value} className="mt-[3px] accent-[var(--petrol)]" />
                        <span>{m.label}</span>
                      </label>
                    ))}
                  </fieldset>
                ))}
                <label className="flex flex-col gap-1 text-[13px] text-ink-muted">
                  Se marcou &quot;Outro motivo&quot;, conte qual (opcional)
                  <input name="motivo_texto" maxLength={200} className="rounded-md border border-line bg-paper-raised px-3 py-2 text-[13.5px] text-ink" />
                </label>
                <SubmitButton
                  pendingText="Dispensando..."
                  className="mt-1 self-start rounded-lg border border-petrol px-4 py-2 text-[13px] font-semibold text-petrol transition-colors hover:bg-gold-soft"
                >
                  Dispensar este negócio
                </SubmitButton>
              </form>
            </details>
          </>
        )}
      </div>
    </article>
  );
}
