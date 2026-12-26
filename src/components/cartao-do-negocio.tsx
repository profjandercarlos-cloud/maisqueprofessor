import { PapelIcon } from "@/components/papel-icon";
import { SubmitButton } from "@/components/submit-button";
import { activatePlan } from "@/app/planos/actions";
import { comecarNegocio } from "@/app/encontrar/actions";
import type { NegocioDaPessoa } from "@/lib/rodadas/fluxo";
import { numerosDoCartao } from "@/lib/rodadas/numeros-do-cartao";
import { LIMITE_DE_PLANOS } from "@/lib/rodadas/regras";

const bloco = "mb-1 font-mono text-[10.5px] tracking-[0.06em] text-gold uppercase";
const texto = "text-[14px] leading-[1.6] text-ink";

function NumerosDaIdeia({ numeros }: { numeros: NonNullable<ReturnType<typeof numerosDoCartao>> }) {
  return (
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
            ["Horas por semana", "no seu ritmo", numeros.cincoAnos.horas],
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
        * Expectativa caso a ideia cresça e vire empresa. É uma simulação, não uma promessa de ganho.
      </p>
    </>
  );
}

function CorpoDoCaminho({ negocio: n, numeros }: { negocio: NegocioDaPessoa; numeros: ReturnType<typeof numerosDoCartao> }) {
  const titulo = n.subtitulo || n.titulo;
  return (
    <>
      <h3 className="mb-4 flex items-center gap-2.5 font-serif text-[21px] leading-tight font-medium tracking-tight text-petrol">
        <PapelIcon papel={n.papel} className="h-[19px] w-[19px] shrink-0 text-petrol" />
        <span>{titulo}</span>
      </h3>

      <div className="flex flex-col gap-3.5">
        {n.porQueCombinaComVoce ? (
          <div>
            <p className={bloco}>A habilidade que você leva para este caminho</p>
            <p className={texto}>{n.porQueCombinaComVoce}</p>
          </div>
        ) : null}
        <div className="rounded-lg border border-line bg-paper p-4">
          <p className={bloco}>Como testar</p>
          <p className={texto}>
            {n.primeiraValidacao} <strong className="font-semibold">Meta: o primeiro cliente pagante.</strong>
          </p>
          {numeros ? (
            <p className="mt-2 text-[12.5px] text-ink-muted">
              Investimento para começar: {numeros.comeco.investimento}. Com menos tempo, só leva mais semanas.
            </p>
          ) : null}
        </div>
        <div>
          <p className={bloco}>Antes de começar, saiba</p>
          <p className={texto}>{n.pontoDeAtencao}</p>
        </div>
        <p className="text-[14px] leading-[1.6] text-ink-muted">
          Se der certo, pode virar: <strong className="font-semibold text-ink">{n.titulo}</strong>
        </p>
        <details>
          <summary className="cursor-pointer text-[13.5px] font-semibold text-petrol">Como isso dá dinheiro e onde pode chegar</summary>
          <div className="mt-3 flex flex-col gap-3">
            <p className={texto}>{n.comoFunciona}</p>
            <div>
              <p className={bloco}>Como gerar receita com esta ideia</p>
              <p className={texto}>{n.comoGerarReceita}</p>
            </div>
            {numeros ? <NumerosDaIdeia numeros={numeros} /> : null}
          </div>
        </details>
      </div>
    </>
  );
}

// Uma das 5 ideias da pessoa: o que é, por que combina com ela, como ganha dinheiro e como começar no caso
// dela. Os botões dependem do estado: oferecida ou com plano.
export function CartaoDoNegocio({ negocio: n, planosCriados }: { negocio: NegocioDaPessoa; planosCriados: number }) {
  const plano = n.plan;
  const numeros = numerosDoCartao(n.ideia);
  const selo = plano
    ? plano.status === "ATIVO"
      ? { texto: "Em execução", classe: "bg-gold text-paper" }
      : { texto: "Plano criado", classe: "bg-gold-soft text-petrol" }
    : null;
  const semVaga = planosCriados >= LIMITE_DE_PLANOS;

  return (
    <article className="rounded-[var(--radius-app)] border border-line bg-paper-raised p-5 shadow-[var(--shadow)]">
      {selo ? (
        <div className="mb-2">
          <span className={`rounded-full px-2.5 py-[3px] font-mono text-[10.5px] tracking-wide uppercase ${selo.classe}`}>{selo.texto}</span>
        </div>
      ) : null}

      {n.emCaminho ? (
        <CorpoDoCaminho negocio={n} numeros={numeros} />
      ) : (
        <>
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
          <p className={bloco}>Como gerar receita com esta ideia</p>
          <p className={texto}>{n.comoGerarReceita}</p>
        </div>

        <div className="rounded-lg border border-line bg-paper p-4">
          <p className={bloco}>Seu começo: um teste, ainda não é a empresa</p>
          <p className={texto}>
            {n.primeiraValidacao} <strong className="font-semibold">Meta: o primeiro cliente pagante.</strong>
          </p>
          {numeros ? <NumerosDaIdeia numeros={numeros} /> : null}
        </div>

        <div>
          <p className={bloco}>Seus desafios nesta ideia de negócio</p>
          <p className={texto}>{n.pontoDeAtencao}</p>
        </div>
      </div>
        </>
      )}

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
                  Tornar este o plano em execução
                </SubmitButton>
              </form>
            ) : null}
          </>
        ) : (
          <>
            {semVaga ? (
              <p className="text-[13.5px] text-ink-muted">Você já criou os {LIMITE_DE_PLANOS} planos de ações possíveis.</p>
            ) : (
              <form action={comecarNegocio.bind(null, n.id)}>
                <SubmitButton
                  pendingText="Montando o seu plano... leva de 1 a 2 minutos, não feche esta página"
                  className="rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90"
                >
                  {n.emCaminho ? "Quero testar este →" : "Começar com esta ideia →"}
                </SubmitButton>
              </form>
            )}
          </>
        )}
      </div>
    </article>
  );
}
