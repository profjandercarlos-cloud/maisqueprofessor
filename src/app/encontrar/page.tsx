import { AppHeader } from "@/components/app-header";
import { ComparacaoDeNegocios } from "@/components/comparacao-de-negocios";
import { IntroDoDiagnostico } from "@/components/intro-do-diagnostico";
import { SubmitButton } from "@/components/submit-button";
import { PollingWait } from "@/app/diagnostico/possibilidades/[roundId]/polling-wait";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { getResumeSlug } from "@/lib/diagnostico/steps";
import { comparativoDoNegocio } from "@/lib/rodadas/comparativo";
import { carregarFluxo } from "@/lib/rodadas/fluxo";
import { RODADA_DE_REFINO, podeRestaurar } from "@/lib/rodadas/regras";
import { enviarMensagemAdmin, refinarBusca, repetirRodadaQueFalhou, restaurarNegocio } from "./actions";

// A escolha dos negócios do catálogo roda depois da resposta (after) e pode levar um tempo.
export const maxDuration = 300;

const botaoPrincipal =
  "inline-block rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90";

export default async function EncontrarMeuNegocioPage({ searchParams }: PageProps<"/encontrar">) {
  const user = await requireActiveAccess();
  const { erro, msg, conflito } = await searchParams;
  const mensagemDeErro = typeof erro === "string" && erro ? erro : null;
  const avisoConflito = typeof conflito === "string" && conflito ? conflito : null;
  const fluxo = await carregarFluxo(user.id);
  const { diagnostic } = fluxo;

  // Antes do diagnóstico concluído, a tela de entrada é "Como o app funciona".
  if (!diagnostic || !fluxo.diagnosticoConcluido) {
    const respostas = (diagnostic?.answers ?? {}) as Record<string, unknown>;
    const comecou = diagnostic !== null && (diagnostic.intention !== "NAO_SEI" || Object.keys(respostas).length > 0);
    const retomar = diagnostic ? getResumeSlug(diagnostic.intention, respostas) : "intencao";
    return (
      <div className="mx-auto w-full max-w-[680px] flex-1 px-5 pb-20">
        <AppHeader progressLabel="ENCONTRAR MEU NEGÓCIO" />
        <IntroDoDiagnostico
          comecarHref={
            retomar === "intencao"
              ? "/diagnostico/intencao?comecar=1"
              : `/diagnostico/${retomar === "concluido" ? "publicos-acessiveis" : retomar}`
          }
          rotuloDoBotao={comecou ? "Continuar o diagnóstico" : "Começar o diagnóstico"}
        />
      </div>
    );
  }

  // Os negócios da rodada que ainda está sendo finalizada só aparecem quando a tabela deles estiver completa.
  const visiveis = fluxo.visiveis.filter((n) => n.roundId !== fluxo.rodadaEmGeracao?.id);
  const comDados = visiveis.map((n) => ({ negocio: n, dados: comparativoDoNegocio(n) }));
  const grupos = [
    { titulo: "Escolhidos pelo seu diagnóstico", itens: comDados.filter((x) => x.negocio.roundNumber !== RODADA_DE_REFINO) },
    { titulo: "Do refino", itens: comDados.filter((x) => x.negocio.roundNumber === RODADA_DE_REFINO) },
  ].filter((g) => g.itens.length > 0);
  const arquivados = fluxo.arquivados.filter((n) => podeRestaurar(n));
  const temLista = visiveis.length > 0;

  return (
    <div className="mx-auto w-full max-w-[860px] flex-1 px-5 pb-20">
      <AppHeader progressLabel="ENCONTRAR MEU NEGÓCIO" />
      <a href="/" className="mb-4 inline-block text-[13px] font-semibold text-petrol hover:underline">
        ← Voltar ao Painel
      </a>
      <h1 className="mb-2 font-serif text-2xl font-medium tracking-tight text-petrol">Encontrar meu negócio</h1>
      <p className="mb-6 max-w-[62ch] text-[14.5px] leading-[1.6] text-ink-muted">
        Compare as ideias de negócio encontradas a partir das suas respostas e escolha por qual começar. Dá para criar até 3 planos
        de ações.
      </p>

      {msg === "enviada" ? (
        <p className="mb-5 rounded-lg bg-gold-soft px-4 py-3 text-[13.5px] text-ink">
          Mensagem enviada. Obrigado: ela ajuda a melhorar o produto.
        </p>
      ) : null}
      {avisoConflito ? (
        <p className="mb-5 rounded-lg bg-gold-soft px-4 py-3 text-[13.5px] leading-[1.55] text-ink">
          <span className="font-semibold">Esta ideia de negócio não coube nas suas condições. </span>
          {avisoConflito}
        </p>
      ) : null}
      {mensagemDeErro ? (
        <p className="mb-5 rounded-lg border border-role-3/40 bg-role-3/10 px-4 py-3 text-[13.5px] text-ink">{mensagemDeErro}</p>
      ) : null}

      {fluxo.rodadas.length === 0 ? (
        <section className="rounded-[var(--radius-app)] border border-gold bg-gold-soft p-6">
          <h2 className="mb-2 font-serif text-[22px] leading-[1.2] font-medium tracking-tight text-petrol">
            Suas respostas estão salvas.
          </h2>
          <p className="mb-5 max-w-[52ch] text-[15px] leading-[1.6] text-ink">
            Confira como entendemos o que você contou e veja as ideias de negócio mais adequadas para você.
          </p>
          <a href="/diagnostico/concluido" className={botaoPrincipal}>
            Conferir e ver minhas ideias de negócio →
          </a>
        </section>
      ) : null}

      {temLista ? <ComparacaoDeNegocios grupos={grupos} /> : null}

      {fluxo.rodadaEmGeracao ? (
        <div className="mt-6">
          <PollingWait
            roundId={fluxo.rodadaEmGeracao.id}
            status={fluxo.rodadaEmGeracao.status}
            updatedAtIso={fluxo.rodadaEmGeracao.updatedAt.toISOString()}
          />
        </div>
      ) : null}

      {fluxo.rodadaQueFalhou?.tipo === "CATALOGO" ? (
        <section className="mt-6 rounded-[var(--radius-app)] border border-line bg-paper-raised p-5">
          <p className="mb-1 font-semibold text-ink">Não conseguimos escolher suas ideias de negócio agora.</p>
          <p className="mb-4 text-[14px] text-ink-muted">Algo deu errado do nosso lado. Nada do que você respondeu foi perdido.</p>
          <form action={repetirRodadaQueFalhou.bind(null, fluxo.rodadaQueFalhou.id)}>
            <SubmitButton pendingText="Tentando de novo..." className={botaoPrincipal}>
              Tentar de novo
            </SubmitButton>
          </form>
        </section>
      ) : null}

      {fluxo.podeRefinar && !fluxo.rodadaEmGeracao ? (
        <section className="mt-6 rounded-[var(--radius-app)] border border-gold bg-gold-soft p-5">
          <p className="mb-2 font-serif text-[20px] leading-[1.25] font-medium tracking-tight text-petrol">
            Quer conhecer mais 4 opções?
          </p>
          <p className="mb-4 text-[14.5px] leading-[1.6] text-ink">
            {fluxo.blocoBRespondido
              ? "Com o que você já contou a mais, criamos 4 novas opções só para você."
              : "Refine a busca: com 6 perguntas rápidas, só de marcar, entendemos melhor quem você é e criamos 4 novas opções só para você."}{" "}
            É opcional e pode ser feito quando quiser.
          </p>
          <form action={refinarBusca}>
            <SubmitButton pendingText="Preparando..." className={botaoPrincipal}>
              Refinar a busca →
            </SubmitButton>
          </form>
        </section>
      ) : null}

      {arquivados.length > 0 ? (
        <details className="mt-6 rounded-[var(--radius-app)] border border-line bg-paper-raised p-4">
          <summary className="cursor-pointer text-[13.5px] font-semibold text-petrol">Arquivados ({arquivados.length})</summary>
          <ul className="mt-3 flex flex-col gap-2">
            {arquivados.map((n) => (
              <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-ink">
                <span>{n.titulo}</span>
                <form action={restaurarNegocio.bind(null, n.id)}>
                  <SubmitButton
                    pendingText="Trazendo..."
                    className="rounded-lg border border-petrol px-3 py-1 text-[12.5px] font-semibold text-petrol hover:bg-gold-soft"
                  >
                    Trazer de volta
                  </SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {!temLista && fluxo.rodadas.length > 0 && !fluxo.rodadaEmGeracao && !fluxo.rodadaQueFalhou ? (
        <section className="mt-6 rounded-[var(--radius-app)] border border-line bg-paper-raised p-5">
          <p className="mb-1 font-semibold text-ink">Sua lista está vazia.</p>
          <p className="mb-4 text-[14px] leading-[1.55] text-ink-muted">
            Traga de volta um dos arquivados. Se nenhum servir, conte abaixo o que faltou.
          </p>
          <form action={enviarMensagemAdmin} className="flex flex-col gap-2.5">
            <textarea
              name="texto"
              rows={3}
              maxLength={1500}
              aria-label="Mensagem para a administração"
              placeholder="Ex.: o que faltou nas opções, o que você esperava encontrar..."
              className="rounded-md border border-line bg-paper px-3 py-2 text-[14px] text-ink"
            />
            <p className="text-[12px] text-ink-muted">Serve para melhorarmos o produto. Não é um pedido de atendimento.</p>
            <SubmitButton
              pendingText="Enviando..."
              className="self-start rounded-lg border border-petrol px-4 py-2 text-[13px] font-semibold text-petrol hover:bg-gold-soft"
            >
              Enviar mensagem
            </SubmitButton>
          </form>
        </section>
      ) : null}

      <p className="mt-9 text-[13px] text-ink-muted">
        Quer reler o que você respondeu?{" "}
        <a href="/diagnostico/respostas" className="font-semibold text-petrol hover:underline">
          Ver as respostas do meu diagnóstico →
        </a>
      </p>
    </div>
  );
}
