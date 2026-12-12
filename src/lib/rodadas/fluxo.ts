// Leitura do estado do fluxo de negócios de uma pessoa: o diagnóstico, as rodadas, os negócios
// (com o plano de cada um) e o que ela pode fazer a seguir. Só consulta; quem altera são as ações.
import { db } from "@/lib/db";
import { getResumeSlug } from "@/lib/diagnostico/steps";
import type { Prisma } from "@/generated/prisma/client";
import {
  proximaRodada,
  vagasLivres,
  type NegocioDoFluxo,
  type ProximaRodada,
  type RodadaDoFluxo,
} from "./vagas";

const incluirPlano = {
  plan: { select: { id: true, status: true, acoes: { select: { status: true } } } },
  ideia: { select: { ficha: true, conteudo: true } },
} satisfies Prisma.PossibilityInclude;

export type NegocioDaPessoa = Prisma.PossibilityGetPayload<{ include: typeof incluirPlano }> & { roundNumber: number };

export type FluxoDaPessoa = {
  diagnostic: Prisma.DiagnosticGetPayload<object> | null;
  diagnosticoConcluido: boolean;
  rodadas: (RodadaDoFluxo & { id: string; updatedAt: Date; vagas: number })[];
  /** Todos os negócios já oferecidos (inclusive os dispensados, para o admin e para as regras). */
  todos: NegocioDaPessoa[];
  /** Os que a pessoa vê: sem os dispensados. */
  visiveis: NegocioDaPessoa[];
  blocoBRespondido: boolean;
  vagasLivres: number;
  proxima: ProximaRodada | null;
  /** A rodada mais recente que ainda está sendo gerada (para a tela de espera). */
  rodadaEmGeracao: { id: string; status: string; updatedAt: Date } | null;
  /** A rodada mais recente falhou (e nenhuma outra foi gerada depois). */
  ultimaRodadaFalhou: boolean;
};

export function paraNegocioDoFluxo(p: NegocioDaPessoa): NegocioDoFluxo {
  return {
    id: p.id,
    status: p.status,
    temPlano: p.plan !== null,
    roundNumber: p.roundNumber,
    ordemNaRodada: p.ordemNaRodada,
    destaque: p.destaque,
  };
}

const EM_GERACAO = ["PENDENTE", "GERANDO", "VALIDANDO", "CORRIGINDO", "PROCESSANDO"];

export async function carregarFluxo(userId: string): Promise<FluxoDaPessoa> {
  const diagnostic = await db.diagnostic.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
  if (!diagnostic) {
    return {
      diagnostic: null,
      diagnosticoConcluido: false,
      rodadas: [],
      todos: [],
      visiveis: [],
      blocoBRespondido: false,
      vagasLivres: 3,
      proxima: null,
      rodadaEmGeracao: null,
      ultimaRodadaFalhou: false,
    };
  }

  const rounds = await db.generationRound.findMany({
    where: { diagnosticId: diagnostic.id },
    orderBy: { roundNumber: "asc" },
    include: { possibilities: { include: incluirPlano, orderBy: { ordemNaRodada: "asc" } } },
  });

  const todos: NegocioDaPessoa[] = rounds.flatMap((r) => r.possibilities.map((p) => ({ ...p, roundNumber: r.roundNumber })));
  const visiveis = todos.filter((p) => p.status !== "REJEITADA");
  const rodadas = rounds.map((r) => ({
    id: r.id,
    roundNumber: r.roundNumber,
    tipo: r.tipo,
    status: r.status,
    updatedAt: r.updatedAt,
    vagas: r.vagas,
  }));

  const blocoBRespondido =
    getResumeSlug(diagnostic.intention, diagnostic.answers as Record<string, unknown>, "B") === "concluido";
  const negociosDoFluxo = todos.map(paraNegocioDoFluxo);
  const ultima = rounds.at(-1);

  return {
    diagnostic,
    diagnosticoConcluido: diagnostic.status === "CONCLUIDO",
    rodadas,
    todos,
    visiveis,
    blocoBRespondido,
    vagasLivres: vagasLivres(negociosDoFluxo),
    proxima: proximaRodada({ rodadas, negocios: negociosDoFluxo, blocoBRespondido }),
    rodadaEmGeracao: ultima && EM_GERACAO.includes(ultima.status) ? { id: ultima.id, status: ultima.status, updatedAt: ultima.updatedAt } : null,
    ultimaRodadaFalhou: ultima?.status === "FALHOU",
  };
}
