// O refino: a segunda (e última) rodada, pela criação livre. Aqui ficam o que ela precisa antes
// (criar com o que a pessoa arquivou) e depois (mostrar 4 dos 5 que o motor gera e classificá-los
// para a tabela comparativa).
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { classificarNegociosOpenAI } from "@/lib/ai-engine/comparativo-openai";
import { logDebugError } from "@/lib/debug-error-log";
import { carregarFluxo } from "./fluxo";
import {
  MOTIVOS_DE_DISPENSA,
  MOTIVO_SOBRA_DA_RODADA,
  NEGOCIOS_POR_RODADA,
  RODADA_DE_REFINO,
  lerMotivos,
  motivosArquivados,
} from "./regras";

const rotuloDoMotivo = (v: string) => MOTIVOS_DE_DISPENSA.find((m) => m.value === v)?.label ?? v;

// Cria a rodada de refino. Devolve o id, ou null se agora não for o momento (refino já feito,
// primeira rodada ainda não pronta ou perguntas do refino sem resposta).
export async function criarRodadaDeRefino(userId: string): Promise<string | null> {
  const fluxo = await carregarFluxo(userId);
  if (!fluxo.diagnostic || !fluxo.podeRefinar || !fluxo.blocoBRespondido) return null;

  const motivos = motivosArquivados(fluxo.todos);
  const escritos = fluxo.arquivados.map((n) => lerMotivos(n.motivoDispensa).texto).filter(Boolean);
  const linhas = [
    "A pessoa já recebeu os negócios abaixo, escolhidos do nosso catálogo. Crie opções NOVAS, claramente diferentes de todas elas.",
    `Negócios que ela já tem (não repita nem proponha variações): ${fluxo.visiveis.map((n) => n.titulo).join("; ") || "nenhum"}.`,
  ];
  if (fluxo.arquivados.length > 0) linhas.push(`Negócios que ela arquivou: ${fluxo.arquivados.map((n) => n.titulo).join("; ")}.`);
  if (motivos.length > 0) linhas.push(`Motivos que ela deu: ${motivos.map(rotuloDoMotivo).join("; ")}. As novas opções devem responder a isso.`);
  if (escritos.length > 0) linhas.push(`O que ela escreveu ao arquivar: ${escritos.join("; ")}.`);

  // Uma tentativa anterior que falhou ocupa o número da rodada: remove antes de criar de novo.
  await db.generationRound.deleteMany({ where: { diagnosticId: fluxo.diagnostic.id, roundNumber: RODADA_DE_REFINO, status: "FALHOU" } });
  const round = await db.generationRound.create({
    data: {
      diagnosticId: fluxo.diagnostic.id,
      roundNumber: RODADA_DE_REFINO,
      tipo: "LIVRE",
      vagas: NEGOCIOS_POR_RODADA,
      motivosDaRodada: motivos,
      feedbackText: linhas.join("\n"),
      status: "PENDENTE",
    },
  });
  return round.id;
}

// O motor livre gera 5; a pessoa recebe 4. O quinto fica registrado como sobra, nunca mostrado.
export async function ajustarRodadaLivre(roundId: string): Promise<void> {
  const geradas = await db.possibility.findMany({
    where: { roundId },
    orderBy: [{ destaque: "desc" }, { createdAt: "asc" }],
    select: { id: true, titulo: true, comoFunciona: true, primeiraValidacao: true, pontoDeAtencao: true },
  });
  const agora = new Date();
  for (const [i, p] of geradas.entries()) {
    await db.possibility.update({
      where: { id: p.id },
      data:
        i < NEGOCIOS_POR_RODADA
          ? { ordemNaRodada: i }
          : { status: "REJEITADA", motivoDispensa: MOTIVO_SOBRA_DA_RODADA, dispensadaEm: agora, ordemNaRodada: i },
    });
  }

  // Classificação para a tabela. Se falhar, os negócios aparecem sem esses dados.
  try {
    const dados = await classificarNegociosOpenAI(geradas.slice(0, NEGOCIOS_POR_RODADA));
    for (const [id, comparativo] of dados) {
      await db.possibility.updateMany({ where: { id, roundId }, data: { comparativo: comparativo as Prisma.InputJsonValue } });
    }
  } catch (err) {
    await logDebugError("refino:comparativo", err);
  }
}
