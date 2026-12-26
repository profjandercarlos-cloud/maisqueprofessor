// Leitura dos negócios de uma pessoa: o diagnóstico, as rodadas, os negócios (com o plano de cada
// um) e o que ela pode fazer. Só consulta; quem altera são as ações.
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { VERSAO_CAMINHOS, trocaDisponivel, type NegocioDoFluxo } from "./regras";

const incluir = {
  plan: { select: { id: true, status: true, acoes: { select: { status: true } } } },
  ideia: { select: { ficha: true, conteudo: true } },
} satisfies Prisma.PossibilityInclude;

export type NegocioDaPessoa = Prisma.PossibilityGetPayload<{ include: typeof incluir }> & {
  roundNumber: number;
  /** Cartão no formato de caminho (rodadas novas). */
  emCaminho: boolean;
};

export type FluxoDaPessoa = {
  diagnostic: Prisma.DiagnosticGetPayload<object> | null;
  diagnosticoConcluido: boolean;
  rodadas: { id: string; roundNumber: number; tipo: string; status: string; updatedAt: Date }[];
  /** Todas as ideias já oferecidas, inclusive as trocadas (para o admin e para as regras). */
  todos: NegocioDaPessoa[];
  /** As da lista da pessoa: sem as trocadas. */
  visiveis: NegocioDaPessoa[];
  /** As que ela trocou. */
  trocados: NegocioDaPessoa[];
  planosCriados: number;
  /** A troca de ideias ainda não foi usada (vale uma vez). */
  podeTrocar: boolean;
  /** A rodada que está sendo gerada agora (para a tela de espera). */
  rodadaEmGeracao: { id: string; status: string; updatedAt: Date } | null;
  /** A rodada mais recente falhou por erro técnico. */
  rodadaQueFalhou: { id: string } | null;
  /** O fio condutor da pessoa (identificado na primeira rodada); null em rodadas antigas. */
  fioCondutor: { nome: string; explicacao: string; habilidades: string[] } | null;
};

export function paraNegocioDoFluxo(p: { id: string; status: NegocioDoFluxo["status"]; plan: unknown }): NegocioDoFluxo {
  return { id: p.id, status: p.status, temPlano: p.plan !== null };
}

const EM_GERACAO = ["PENDENTE", "GERANDO", "VALIDANDO", "CORRIGINDO", "PROCESSANDO"];


export async function carregarFluxo(userId: string): Promise<FluxoDaPessoa> {
  const [diagnostic, planosCriados] = await Promise.all([
    db.diagnostic.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } }),
    db.plan.count({ where: { userId } }),
  ]);
  const vazio = {
    rodadas: [],
    todos: [],
    visiveis: [],
    trocados: [],
    planosCriados,
    podeTrocar: false,
    rodadaEmGeracao: null,
    rodadaQueFalhou: null,
    fioCondutor: null,
  };
  if (!diagnostic) return { ...vazio, diagnostic: null, diagnosticoConcluido: false };

  const rounds = await db.generationRound.findMany({
    where: { diagnosticId: diagnostic.id },
    orderBy: { roundNumber: "asc" },
    include: { possibilities: { include: incluir, orderBy: { ordemNaRodada: "asc" } } },
  });

  const todos: NegocioDaPessoa[] = rounds.flatMap((r) => r.possibilities.map((p) => ({ ...p, roundNumber: r.roundNumber, emCaminho: r.versaoMotor === VERSAO_CAMINHOS })));
  const rodadas = rounds.map((r) => ({ id: r.id, roundNumber: r.roundNumber, tipo: r.tipo as string, status: r.status as string, updatedAt: r.updatedAt }));
  const ultima = rodadas.at(-1);
  const fioCondutor = rounds
    .map((r) => r.macroNicho as { nome?: unknown; explicacao?: unknown; habilidades?: unknown } | null)
    .find((f) => f && typeof f.nome === "string" && typeof f.explicacao === "string");
  return {
    diagnostic,
    diagnosticoConcluido: diagnostic.status === "CONCLUIDO",
    rodadas,
    todos,
    visiveis: todos.filter((p) => p.status !== "REJEITADA"),
    trocados: todos.filter((p) => p.status === "REJEITADA"),
    planosCriados,
    podeTrocar: trocaDisponivel(rodadas),
    rodadaEmGeracao: ultima && EM_GERACAO.includes(ultima.status) ? { id: ultima.id, status: ultima.status, updatedAt: ultima.updatedAt } : null,
    rodadaQueFalhou: ultima?.status === "FALHOU" ? { id: ultima.id } : null,
    fioCondutor: fioCondutor
      ? {
          nome: fioCondutor.nome as string,
          explicacao: fioCondutor.explicacao as string,
          habilidades: Array.isArray(fioCondutor.habilidades) ? (fioCondutor.habilidades as string[]) : [],
        }
      : null,
  };
}
