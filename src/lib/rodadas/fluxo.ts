// Leitura dos negócios de uma pessoa: o diagnóstico, as rodadas, os negócios (com o plano de cada
// um) e o que ela pode fazer. Só consulta; quem altera são as ações.
import { db } from "@/lib/db";
import { getResumeSlug } from "@/lib/diagnostico/steps";
import type { Prisma } from "@/generated/prisma/client";
import { refinoDisponivel, type NegocioDoFluxo } from "./regras";

const incluir = {
  plan: { select: { id: true, status: true, acoes: { select: { status: true } } } },
  ideia: { select: { ficha: true, conteudo: true } },
} satisfies Prisma.PossibilityInclude;

export type NegocioDaPessoa = Prisma.PossibilityGetPayload<{ include: typeof incluir }> & { roundNumber: number };

export type FluxoDaPessoa = {
  diagnostic: Prisma.DiagnosticGetPayload<object> | null;
  diagnosticoConcluido: boolean;
  rodadas: { id: string; roundNumber: number; tipo: "CATALOGO" | "LIVRE"; status: string; updatedAt: Date }[];
  /** Todos os negócios já oferecidos, inclusive os arquivados (para o admin e para as regras). */
  todos: NegocioDaPessoa[];
  /** Os da lista da pessoa: sem os arquivados. */
  visiveis: NegocioDaPessoa[];
  /** Os que ela arquivou e pode trazer de volta. */
  arquivados: NegocioDaPessoa[];
  planosCriados: number;
  blocoBRespondido: boolean;
  podeRefinar: boolean;
  /** A rodada que está sendo gerada agora (para a tela de espera). */
  rodadaEmGeracao: { id: string; status: string; updatedAt: Date } | null;
  /** A rodada mais recente falhou por erro técnico. */
  rodadaQueFalhou: { id: string; tipo: "CATALOGO" | "LIVRE" } | null;
};

export function paraNegocioDoFluxo(p: { id: string; status: NegocioDoFluxo["status"]; plan: unknown }): NegocioDoFluxo {
  return { id: p.id, status: p.status, temPlano: p.plan !== null };
}

const EM_GERACAO = ["PENDENTE", "GERANDO", "VALIDANDO", "CORRIGINDO", "PROCESSANDO"];

// A rodada livre vira "concluída" um pouco antes de a classificação da tabela terminar (alguns
// segundos). Nessa janela ela ainda conta como em geração, para a pessoa não ver a tabela vazia.
const JANELA_DA_CLASSIFICACAO_MS = 3 * 60 * 1000;

export async function carregarFluxo(userId: string): Promise<FluxoDaPessoa> {
  const [diagnostic, planosCriados] = await Promise.all([
    db.diagnostic.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } }),
    db.plan.count({ where: { userId } }),
  ]);
  const vazio = {
    rodadas: [],
    todos: [],
    visiveis: [],
    arquivados: [],
    planosCriados,
    blocoBRespondido: false,
    podeRefinar: false,
    rodadaEmGeracao: null,
    rodadaQueFalhou: null,
  };
  if (!diagnostic) return { ...vazio, diagnostic: null, diagnosticoConcluido: false };

  const rounds = await db.generationRound.findMany({
    where: { diagnosticId: diagnostic.id },
    orderBy: { roundNumber: "asc" },
    include: { possibilities: { include: incluir, orderBy: { ordemNaRodada: "asc" } } },
  });

  const todos: NegocioDaPessoa[] = rounds.flatMap((r) => r.possibilities.map((p) => ({ ...p, roundNumber: r.roundNumber })));
  const rodadas = rounds.map((r) => ({ id: r.id, roundNumber: r.roundNumber, tipo: r.tipo, status: r.status as string, updatedAt: r.updatedAt }));
  const ultima = rodadas.at(-1);
  const classificando =
    ultima?.tipo === "LIVRE" &&
    ultima.status === "CONCLUIDO" &&
    Date.now() - ultima.updatedAt.getTime() < JANELA_DA_CLASSIFICACAO_MS &&
    rounds.at(-1)!.possibilities.some((p) => p.status !== "REJEITADA" && p.comparativo === null);

  return {
    diagnostic,
    diagnosticoConcluido: diagnostic.status === "CONCLUIDO",
    rodadas,
    todos,
    visiveis: todos.filter((p) => p.status !== "REJEITADA"),
    arquivados: todos.filter((p) => p.status === "REJEITADA"),
    planosCriados,
    blocoBRespondido:
      getResumeSlug(diagnostic.intention, diagnostic.answers as Record<string, unknown>, "B") === "concluido",
    podeRefinar: refinoDisponivel(rodadas),
    rodadaEmGeracao:
      ultima && (EM_GERACAO.includes(ultima.status) || classificando)
        ? { id: ultima.id, status: classificando ? "PROCESSANDO" : ultima.status, updatedAt: ultima.updatedAt }
        : null,
    rodadaQueFalhou: ultima?.status === "FALHOU" ? { id: ultima.id, tipo: ultima.tipo } : null,
  };
}
