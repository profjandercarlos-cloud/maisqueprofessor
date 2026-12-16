import type { ReactNode } from "react";
import { AppHeader } from "@/components/app-header";
import { PresencaMarcada } from "@/components/presenca-marcada";
import { ProgressoPlano } from "@/components/progresso-plano";
import { SubmitButton } from "@/components/submit-button";
import { marcarPresencaAction } from "@/app/lista-de-presenca/actions";
import { db } from "@/lib/db";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { getResumeSlug } from "@/lib/diagnostico/steps";
import { lerTrilha, proximoPasso } from "@/lib/plano/metas";
import { contextoDaPessoa } from "@/lib/presenca/contexto";
import { diaLocal } from "@/lib/presenca/dias";
import { diasDePresenca, estadoDeHoje } from "@/lib/presenca/servico";
import { carregarFluxo } from "@/lib/rodadas/fluxo";
import { LIMITE_DE_PLANOS, MOTIVO_SOBRA_DA_RODADA, NEGOCIOS_POR_RODADA, lerMotivos } from "@/lib/rodadas/regras";

const botaoPrincipal =
  "inline-block rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90";
const botaoSimples =
  "inline-block rounded-lg border border-petrol px-4 py-2 text-[13px] font-semibold text-petrol transition-colors hover:bg-gold-soft";

function Bloco({ titulo, resumo, children }: { titulo: string; resumo: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-[var(--radius-app)] border border-line bg-paper-raised p-5 shadow-[var(--shadow)]">
      <h2 className="mb-1 font-serif text-[19px] font-medium tracking-tight text-petrol">{titulo}</h2>
      <div className="mb-4 text-[14.5px] leading-[1.6] text-ink">{resumo}</div>
      {children}
    </section>
  );
}

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireActiveAccess();
  const query = await searchParams;

  const dias = await diasDePresenca(user.id);
  const presenteHoje = dias.includes(diaLocal(new Date()));

  // Logo depois de marcar presença, a confirmação com a dica do dia.
  if (presenteHoje && query.presente === "1") {
    const contexto = await contextoDaPessoa(user.id);
    const estado = await estadoDeHoje(user.id, { nome: contexto.nome, proximaAcao: contexto.proximaAcao });
    return (
      <div className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-20">
        <AppHeader progressLabel="PRESENÇA" />
        <PresencaMarcada estado={estado} nome={contexto.nome} />
      </div>
    );
  }

  const [fluxo, planoAtivo, dbUser] = await Promise.all([
    carregarFluxo(user.id),
    db.plan.findFirst({
      where: { userId: user.id, status: "ATIVO" },
      include: { possibility: true, acoes: { orderBy: { sequencia: "asc" } } },
    }),
    db.user.findUnique({ where: { id: user.id }, select: { name: true } }),
  ]);

  const { diagnostic } = fluxo;
  const gerados = fluxo.todos.filter((n) => !lerMotivos(n.motivoDispensa).codigos.includes(MOTIVO_SOBRA_DA_RODADA)).length;
  const maximo = NEGOCIOS_POR_RODADA * 2;
  const trilha = lerTrilha(planoAtivo?.trilha);
  const passo = planoAtivo ? proximoPasso(planoAtivo.acoes, trilha) : null;
  const primeiroNome = dbUser?.name?.split(/\s+/)[0] ?? user.email;

  // O que a pessoa já fez para encontrar o negócio, e o botão que leva ao próximo passo.
  const encontrar = !diagnostic
    ? { texto: "Responda o diagnóstico para receber as ideias de negócio mais adequadas a você.", botao: "Começar", href: "/encontrar" }
    : !fluxo.diagnosticoConcluido
      ? {
          texto: "O diagnóstico está em andamento. Suas respostas estão salvas.",
          botao: "Continuar o diagnóstico",
          href: `/diagnostico/${getResumeSlug(diagnostic.intention, diagnostic.answers as Record<string, unknown>)}`,
        }
      : fluxo.rodadas.length === 0
        ? { texto: "Diagnóstico concluído. Falta conferir e ver as suas ideias de negócio.", botao: "Conferir e ver", href: "/diagnostico/concluido" }
        : {
            texto: `Você já tem ${gerados} de ${maximo} ideias de negócio.${
              fluxo.podeRefinar ? " Refine a busca quando quiser para ver mais 4." : ""
            }`,
            botao: "Ver as minhas ideias de negócio",
            href: "/encontrar",
          };

  return (
    <div className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-20">
      <AppHeader progressLabel="PAINEL" />

      <h1 className="mb-2 font-serif text-[clamp(28px,5vw,38px)] leading-[1.15] font-medium tracking-tight text-petrol">
        Olá, {primeiroNome}.
      </h1>
      <p className="mb-7 max-w-[56ch] text-[15px] leading-[1.6] text-ink-muted">
        Que bom ter você aqui. Primeiro você encontra o negócio; depois cria a sua renda, um passo de cada vez.
      </p>

      <div className="flex flex-col gap-4">
        <Bloco titulo="1. Encontrar meu negócio" resumo={encontrar.texto}>
          <a href={encontrar.href} className={planoAtivo ? botaoSimples : botaoPrincipal}>
            {encontrar.botao} →
          </a>
        </Bloco>

        <Bloco
          titulo="2. Criar minha renda"
          resumo={
            <>
              <p>
                {fluxo.planosCriados} de {LIMITE_DE_PLANOS} planos de ações criados.
              </p>
              {planoAtivo ? (
                <p className="mt-1">
                  Em execução: <span className="font-semibold">{planoAtivo.possibility.titulo}</span>
                  {passo?.tipo === "acao"
                    ? `. Próximo passo: ${passo.acao.nome} (meta ${passo.meta}).`
                    : passo?.tipo === "escolher"
                      ? `. Próximo passo: abrir a meta ${passo.meta}.`
                      : ". As três metas estão concluídas."}
                </p>
              ) : null}
            </>
          }
        >
          {planoAtivo ? (
            <>
              {planoAtivo.acoes.length > 0 ? (
                <div className="mb-4">
                  <ProgressoPlano acoes={planoAtivo.acoes} trilha={trilha} />
                </div>
              ) : null}
              <a href={`/planos/${planoAtivo.id}`} className={botaoPrincipal}>
                Continuar →
              </a>
            </>
          ) : (
            <a href="/planos" className={botaoSimples}>
              Ver meus planos →
            </a>
          )}
        </Bloco>

        <Bloco
          titulo="Presença"
          resumo={
            <>
              {dias.length === 0
                ? "Marque presença nos dias em que você vai avançar."
                : `Você marcou presença em ${dias.length} ${dias.length === 1 ? "dia" : "dias"}.`}
              {presenteHoje ? " Hoje já está marcado." : ""}
            </>
          }
        >
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {!presenteHoje ? (
              <form action={marcarPresencaAction}>
                <SubmitButton pendingText="Registrando..." className={botaoSimples}>
                  Marcar presença de hoje
                </SubmitButton>
              </form>
            ) : null}
            <a href="/lista-de-presenca" className="text-[13px] font-semibold text-petrol hover:underline">
              Ver calendário e dicas →
            </a>
          </div>
        </Bloco>
      </div>
    </div>
  );
}
