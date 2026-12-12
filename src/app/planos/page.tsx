import { AppHeader } from "@/components/app-header";
import { CartaoDoNegocio } from "@/components/cartao-do-negocio";
import { PapelIcon } from "@/components/papel-icon";
import { ProgressoPlano } from "@/components/progresso-plano";
import { SubmitButton } from "@/components/submit-button";
import { PollingWait } from "@/app/diagnostico/possibilidades/[roundId]/polling-wait";
import { db } from "@/lib/db";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { getResumeSlug } from "@/lib/diagnostico/steps";
import { resumoDasAcoes } from "@/lib/plano/acoes";
import { carregarFluxo } from "@/lib/rodadas/fluxo";
import { LIMITE_DE_VAGAS, RODADA_FINAL } from "@/lib/rodadas/vagas";
import { buscarOutrasOpcoes, enviarMensagemAdmin, repetirRodadaQueFalhou } from "./rodadas-actions";

// A escolha dos negócios do catálogo roda aqui mesmo, depois da resposta (after), e pode levar um tempo.
export const maxDuration = 300;

const botaoPrincipal =
  "inline-block rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90";

function MensagemParaAdministracao() {
  return (
    <form action={enviarMensagemAdmin} className="flex flex-col gap-2.5">
      <label className="text-[13.5px] font-semibold text-ink" htmlFor="mensagem-admin">
        Mensagem para a administração (opcional)
      </label>
      <textarea
        id="mensagem-admin"
        name="texto"
        rows={3}
        maxLength={1500}
        placeholder="Ex.: o que faltou nas opções, o que você esperava encontrar..."
        className="rounded-md border border-line bg-paper px-3 py-2 text-[14px] text-ink"
      />
      <p className="text-[12px] text-ink-muted">Isso serve para melhorarmos o produto. Não é um pedido de atendimento e não terá resposta individual.</p>
      <SubmitButton
        pendingText="Enviando..."
        className="self-start rounded-lg border border-petrol px-4 py-2 text-[13px] font-semibold text-petrol transition-colors hover:bg-gold-soft"
      >
        Enviar mensagem
      </SubmitButton>
    </form>
  );
}

export default async function CriarMinhaRendaPage({ searchParams }: PageProps<"/planos">) {
  const user = await requireActiveAccess();
  const { erro, msg, conflito } = await searchParams;
  const avisoConflito = typeof conflito === "string" && conflito ? conflito : null;
  const mensagemDeErro = typeof erro === "string" && erro && erro !== "motivo" ? erro : null;
  const fluxo = await carregarFluxo(user.id);

  // O negócio em execução agora: progresso e próxima ação, sempre no alto.
  const planoAtivo = await db.plan.findFirst({
    where: { userId: user.id, status: "ATIVO" },
    include: { possibility: true, acoes: { orderBy: { sequencia: "asc" } } },
  });
  const resumo = planoAtivo ? resumoDasAcoes(planoAtivo.acoes) : null;
  const proximaAcao =
    planoAtivo && resumo?.proxima != null ? planoAtivo.acoes.find((a) => a.sequencia === resumo.proxima) : undefined;

  const diagnostic = fluxo.diagnostic;
  const emAndamento = diagnostic && !fluxo.diagnosticoConcluido;
  const semRodadas = fluxo.diagnosticoConcluido && fluxo.rodadas.length === 0;
  const tem = fluxo.visiveis.length > 0;
  const houveDispensa = fluxo.todos.some((n) => n.status === "REJEITADA");
  const ultimaFalhou = fluxo.ultimaRodadaFalhou ? fluxo.rodadas.at(-1) : undefined;

  // Última busca: os 3 novos (criação livre) aparecem completos; o que a pessoa já guardou, em resumo.
  const novosDaFinal = fluxo.visiveis.filter((n) => n.roundNumber === RODADA_FINAL && n.status === "PENDENTE" && !n.plan);
  const modoFinal = novosDaFinal.length > 0;
  const idsDosNovos = new Set(novosDaFinal.map((n) => n.id));
  const doDia = fluxo.visiveis.filter((n) => !idsDosNovos.has(n.id));
  const guardadosSemPlano = fluxo.visiveis.filter((n) => n.status === "APROVADA" && !n.plan && !idsDosNovos.has(n.id));
  const jaTem = fluxo.visiveis.filter((n) => !idsDosNovos.has(n.id) && (n.status === "APROVADA" || n.plan)).length;
  const reabertos = fluxo.visiveis.filter((n) => n.reabertaEm !== null && n.status === "PENDENTE");
  const semNenhum = fluxo.diagnosticoConcluido && fluxo.rodadas.length > 0 && !tem && !fluxo.rodadaEmGeracao && !ultimaFalhou && !fluxo.proxima;

  return (
    <div className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-20">
      <AppHeader progressLabel="CRIAR MINHA RENDA" />

      <h1 className="mb-2 font-serif text-2xl font-medium tracking-tight text-petrol">Criar minha renda</h1>
      <p className="mb-6 max-w-[60ch] text-[14.5px] leading-[1.6] text-ink-muted">
        {tem
          ? "Com base nas suas respostas, estes são os negócios mais adequados para você neste momento. Comece o que fizer mais sentido: o plano de ações é montado para o seu caso."
          : "Responda o diagnóstico para descobrir quais negócios combinam com a sua experiência, as suas habilidades e o seu momento de vida, com o passo a passo para começar."}
      </p>

      {msg === "enviada" ? (
        <p className="mb-5 rounded-lg bg-gold-soft px-4 py-3 text-[13.5px] leading-[1.55] text-ink">
          Mensagem enviada. Obrigado: ela ajuda a melhorar o produto.
        </p>
      ) : null}

      {avisoConflito ? (
        <p className="mb-5 rounded-lg bg-gold-soft px-4 py-3 text-[13.5px] leading-[1.55] text-ink">
          <span className="font-semibold">Este negócio não coube nas suas condições. </span>
          {avisoConflito}
        </p>
      ) : null}

      {mensagemDeErro ? (
        <p className="mb-5 rounded-lg border border-role-3/40 bg-role-3/10 px-4 py-3 text-[13.5px] leading-[1.55] text-ink">{mensagemDeErro}</p>
      ) : null}

      {erro === "motivo" ? (
        <p className="mb-5 rounded-lg bg-gold-soft px-4 py-3 text-[13.5px] leading-[1.55] text-ink">
          Escolha o motivo para dispensar o negócio. Isso melhora as próximas opções.
        </p>
      ) : null}

      {planoAtivo ? (
        <section className="mb-7 rounded-[var(--radius-app)] border-2 border-petrol bg-paper-raised p-5 shadow-[var(--shadow)]">
          <p className="mb-2 font-mono text-[10.5px] tracking-[0.06em] text-gold uppercase">Em execução agora</p>
          <a
            href={`/planos/${planoAtivo.id}`}
            className="mb-4 flex items-center gap-2.5 font-serif text-[20px] leading-tight font-medium tracking-tight text-petrol hover:underline"
          >
            <PapelIcon papel={planoAtivo.possibility.papel} className="h-[20px] w-[20px] shrink-0 text-petrol" />
            <span>{planoAtivo.possibility.titulo}</span>
          </a>
          {planoAtivo.acoes.length > 0 ? (
            <>
              <div className="mb-4">
                <ProgressoPlano acoes={planoAtivo.acoes} mostrarLegenda={false} />
              </div>
              {proximaAcao ? (
                <p className="mb-4 text-[13.5px] leading-[1.55] text-ink-muted">
                  <span className="font-semibold text-ink">Próxima ação:</span> {proximaAcao.sequencia}. {proximaAcao.nome}
                </p>
              ) : (
                <p className="mb-4 text-[13.5px] leading-[1.55] text-ink-muted">Você concluiu todas as ações deste negócio.</p>
              )}
            </>
          ) : null}
          <a href={`/planos/${planoAtivo.id}`} className={botaoPrincipal}>
            Continuar →
          </a>
        </section>
      ) : null}

      {/* 1. Ainda sem diagnóstico, ou ele está em andamento. */}
      {!diagnostic || emAndamento ? (
        <section className="rounded-[var(--radius-app)] border border-gold bg-gold-soft p-6">
          <h2 className="mb-2 font-serif text-[22px] leading-[1.2] font-medium tracking-tight text-petrol">
            Descubra os negócios mais adequados para você.
          </h2>
          <p className="mb-5 max-w-[52ch] text-[15px] leading-[1.6] text-ink">
            Você responde 21 perguntas sobre o que já viveu: a sua experiência, as habilidades e competências que
            desenvolveu, o que quer e o momento de vida em que está. São essas respostas que norteiam a escolha: o
            diagnóstico mostra os {LIMITE_DE_VAGAS} negócios mais adequados para você agora, e explica por quê. Do que
            você escolher, montamos o passo a passo. Dá para parar e continuar depois: tudo fica salvo.
          </p>
          <a
            href={
              diagnostic
                ? `/diagnostico/${getResumeSlug(diagnostic.intention, diagnostic.answers as Record<string, unknown>)}`
                : "/diagnostico/intencao"
            }
            className={botaoPrincipal}
          >
            {diagnostic ? "Continuar o diagnóstico" : "Começar o diagnóstico"} →
          </a>
        </section>
      ) : null}

      {/* 2. Diagnóstico pronto, negócios ainda não gerados: a conferência vem antes. */}
      {semRodadas ? (
        <section className="rounded-[var(--radius-app)] border border-gold bg-gold-soft p-6">
          <h2 className="mb-2 font-serif text-[22px] leading-[1.2] font-medium tracking-tight text-petrol">
            Suas respostas estão salvas.
          </h2>
          <p className="mb-5 max-w-[52ch] text-[15px] leading-[1.6] text-ink">
            Confira como entendemos o que você contou e veja os negócios mais adequados para você.
          </p>
          <a href="/diagnostico/concluido" className={botaoPrincipal}>
            Conferir e ver meus negócios →
          </a>
        </section>
      ) : null}

      {/* 3. Gerando. */}
      {fluxo.rodadaEmGeracao ? (
        <PollingWait
          roundId={fluxo.rodadaEmGeracao.id}
          status={fluxo.rodadaEmGeracao.status}
          updatedAtIso={fluxo.rodadaEmGeracao.updatedAt.toISOString()}
        />
      ) : null}

      {/* 4. A última geração falhou por erro técnico: a mesma vez é tentada de novo. */}
      {ultimaFalhou ? (
        <section className="mb-6 rounded-[var(--radius-app)] border border-line bg-paper-raised p-5">
          <p className="mb-1 font-semibold text-ink">Não conseguimos escolher seus negócios agora.</p>
          <p className="mb-4 text-[14px] leading-[1.55] text-ink-muted">
            Algo deu errado do nosso lado. Nada do que você respondeu foi perdido, e esta tentativa não conta contra você.
          </p>
          <form action={repetirRodadaQueFalhou.bind(null, ultimaFalhou.id)}>
            <SubmitButton pendingText="Tentando de novo..." className={botaoPrincipal}>
              Tentar de novo
            </SubmitButton>
          </form>
        </section>
      ) : null}

      {/* Devolvemos os melhores que a pessoa dispensou, depois de ela ficar sem nenhum negócio. */}
      {reabertos.length > 0 ? (
        <section className="mb-6 rounded-[var(--radius-app)] border border-gold bg-gold-soft p-5">
          <p className="mb-1 font-serif text-[18px] font-medium tracking-tight text-petrol">Vamos rever os que mais combinaram com você.</p>
          <p className="mb-4 text-[14px] leading-[1.55] text-ink">
            Estes foram os que mais combinaram com você entre os que já vimos. Escolha um para começar. Se quiser, conte
            abaixo as dificuldades que teve para encontrar um negócio, para melhorarmos o produto.
          </p>
          <MensagemParaAdministracao />
        </section>
      ) : null}

      {/* 5. Os negócios da pessoa. Na última busca: o que já tem em resumo, e os 3 novos completos. */}
      {modoFinal ? (
        <>
          {doDia.length > 0 ? (
            <section className="mb-6 rounded-[var(--radius-app)] border border-line bg-paper-raised p-4" aria-label="Suas escolhas até agora">
              <p className="mb-2 font-mono text-[10.5px] tracking-[0.06em] text-gold uppercase">Suas escolhas até agora</p>
              <ul className="flex flex-col gap-1.5">
                {doDia.map((n) => (
                  <li key={n.id} className="flex flex-wrap items-center justify-between gap-2 text-[14px] text-ink">
                    <span className="font-medium">{n.titulo}</span>
                    <span className="text-[12.5px] text-ink-muted">
                      {n.plan ? (n.plan.status === "ATIVO" ? "Em execução" : "Plano criado") : n.status === "APROVADA" ? "Guardado" : "Para decidir"}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
          <p className="mb-3 font-serif text-[18px] font-medium tracking-tight text-petrol">Novas opções, só para você</p>
          <section className="flex flex-col gap-5" aria-label="Novas opções">
            {novosDaFinal.map((n) => (
              <CartaoDoNegocio
                key={n.id}
                negocio={n}
                trocarPor={guardadosSemPlano.map((g) => ({ id: g.id, titulo: g.titulo }))}
                permitirGuardar={jaTem < LIMITE_DE_VAGAS}
              />
            ))}
          </section>
        </>
      ) : tem ? (
        <section className="flex flex-col gap-5" aria-label="Seus negócios">
          {fluxo.visiveis.map((n) => (
            <CartaoDoNegocio key={n.id} negocio={n} />
          ))}
        </section>
      ) : null}

      {/* Depois de tudo, sem nenhum negócio: o que fazer. */}
      {semNenhum ? (
        <section className="rounded-[var(--radius-app)] border border-gold bg-gold-soft p-5">
          <p className="mb-1 font-serif text-[18px] font-medium tracking-tight text-petrol">Ainda não encontramos o negócio certo para você.</p>
          <p className="mb-4 text-[14px] leading-[1.55] text-ink">
            Conte abaixo as dificuldades que você teve. Sua mensagem chega à administração e nos ajuda a melhorar as
            opções que oferecemos.
          </p>
          <MensagemParaAdministracao />
        </section>
      ) : null}

      {/* 6. Vaga livre depois de dispensar: a próxima busca. */}
      {fluxo.proxima && houveDispensa && !fluxo.rodadaEmGeracao ? (
        <section className="mt-7 rounded-[var(--radius-app)] border border-gold bg-gold-soft p-5">
          <p className="mb-1 font-serif text-[18px] font-medium tracking-tight text-petrol">
            {fluxo.vagasLivres === 1 ? "Falta 1 negócio para completar a sua lista." : `Faltam ${fluxo.vagasLivres} negócios para completar a sua lista.`}
          </p>
          {fluxo.proxima.tipo === "CATALOGO" ? (
            <p className="mb-4 text-[14px] leading-[1.55] text-ink">
              Vamos buscar {fluxo.proxima.quantidade === 1 ? "outra opção" : "outras opções"} levando em conta o que você nos contou ao dispensar.
            </p>
          ) : (
            <p className="mb-4 text-[14px] leading-[1.55] text-ink">
              {fluxo.proxima.precisaDoBlocoB
                ? "Para acertar melhor, precisamos de mais algumas respostas (são 11 perguntas). Com elas vamos criar 3 novas opções só para você. Esta será a última busca, e você poderá trocar algum negócio que guardou por uma das novas."
                : "Vamos criar 3 novas opções só para você. Esta será a última busca, e você poderá trocar algum negócio que guardou por uma das novas."}
            </p>
          )}
          <form action={buscarOutrasOpcoes}>
            <SubmitButton pendingText="Preparando..." className={botaoPrincipal}>
              {fluxo.proxima.tipo === "LIVRE" && fluxo.proxima.precisaDoBlocoB ? "Responder e ver novas opções →" : "Buscar outras opções →"}
            </SubmitButton>
          </form>
        </section>
      ) : null}

      {fluxo.diagnosticoConcluido ? (
        <p className="mt-9 text-[13px] text-ink-muted">
          Quer reler o que você respondeu?{" "}
          <a href="/diagnostico/respostas" className="font-semibold text-petrol hover:underline">
            Ver as respostas do meu diagnóstico →
          </a>
        </p>
      ) : null}
    </div>
  );
}
