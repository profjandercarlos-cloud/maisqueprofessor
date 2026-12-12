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
import { LIMITE_DE_VAGAS } from "@/lib/rodadas/vagas";
import { buscarOutrasOpcoes, repetirRodadaQueFalhou } from "./rodadas-actions";

// A escolha dos negócios do catálogo roda aqui mesmo, depois da resposta (after), e pode levar um tempo.
export const maxDuration = 300;

const botaoPrincipal =
  "inline-block rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90";

export default async function CriarMinhaRendaPage({ searchParams }: PageProps<"/planos">) {
  const user = await requireActiveAccess();
  const { erro } = await searchParams;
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

  return (
    <div className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-20">
      <AppHeader progressLabel="CRIAR MINHA RENDA" />

      <h1 className="mb-2 font-serif text-2xl font-medium tracking-tight text-petrol">Criar minha renda</h1>
      <p className="mb-6 max-w-[60ch] text-[14.5px] leading-[1.6] text-ink-muted">
        {tem
          ? "Estes são os negócios escolhidos para você. Comece o que fizer mais sentido: o plano de ações é montado para o seu caso."
          : "Responda o diagnóstico e receba negócios escolhidos para você, com o passo a passo para começar o que escolher."}
      </p>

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
            Receba negócios feitos para você.
          </h2>
          <p className="mb-5 max-w-[52ch] text-[15px] leading-[1.6] text-ink">
            Você responde 21 perguntas sobre o que já fez, o que sabe e as suas condições. Com isso, escolhemos {LIMITE_DE_VAGAS}{" "}
            negócios para você e, do que você escolher, montamos o passo a passo. Dá para parar e continuar depois: tudo
            fica salvo.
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
            Confira como entendemos o que você contou e veja os negócios escolhidos para você.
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

      {/* 5. Os negócios da pessoa. */}
      {tem ? (
        <section className="flex flex-col gap-5" aria-label="Seus negócios">
          {fluxo.visiveis.map((n) => (
            <CartaoDoNegocio key={n.id} negocio={n} />
          ))}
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
    </div>
  );
}
