// Cria o plano de ações de UM negócio da pessoa. É o mesmo motor para os dois tipos de negócio:
//   - do catálogo: parte da ficha revisada (o primeiro serviço do catálogo) e a adaptação ao caso dela;
//   - da criação livre: parte do texto que o motor escreveu.
// O orçamento e as horas vêm do diagnóstico (a pessoa não responde mais nada para criar o plano).
// A criação chama a IA e leva de 1 a 2 minutos. Devolve o resultado; quem chama decide o redirecionamento.
import { db } from "@/lib/db";
import { NivelExecucao, type Prisma } from "@/generated/prisma/client";
import { escreverTextosDoPlanoOpenAI } from "@/lib/ai-engine/plano-metas-openai";
import { formatDiagnosticInput } from "@/lib/ai-engine/format-diagnostic-input";
import { logDebugError } from "@/lib/debug-error-log";
import { orcamentoValido } from "@/lib/adequacao/orcamento";
import { lerConteudo } from "@/lib/ideias/conteudo";
import { donoDoNegocio } from "@/lib/plano/dono-do-negocio";
import { acoesDoPlano } from "@/lib/plano/estrutura";
import { DIAS_DE_PRAZO, MEDALHAS_DAS_METAS } from "@/lib/plano/metas";
import { somarDias } from "@/lib/plano/prazos";
import { LIMITE_DE_PLANOS, MOTIVO_NAO_CABE } from "@/lib/rodadas/regras";
import { deepGet } from "@/lib/wizard/deep-set";

export type ResultadoDoPlano =
  | { tipo: "criado"; planId: string; ativo: boolean }
  | { tipo: "ja_existe"; planId: string }
  | { tipo: "conflito"; aviso: string }
  | { tipo: "erro"; mensagem: string };

export async function criarPlanoDoNegocio(userId: string, possibilityId: string): Promise<ResultadoDoPlano> {
  const possibility = await db.possibility.findUnique({
    where: { id: possibilityId },
    include: { round: { include: { diagnostic: true } }, plan: true, ideia: { select: { conteudo: true } } },
  });
  if (!possibility || donoDoNegocio(possibility) !== userId) return { tipo: "erro", mensagem: "Ideia de negócio não encontrada." };
  if (possibility.plan) return { tipo: "ja_existe", planId: possibility.plan.id };
  if (possibility.status === "REJEITADA") return { tipo: "erro", mensagem: "Esta ideia foi arquivada e não pode ser começada." };
  if (!possibility.round) return { tipo: "erro", mensagem: "Esta ideia de negócio não está ligada a um diagnóstico." };
  if ((await db.plan.count({ where: { userId } })) >= LIMITE_DE_PLANOS) {
    return { tipo: "erro", mensagem: `Você já criou os ${LIMITE_DE_PLANOS} planos de ações possíveis.` };
  }

  const diagnostic = possibility.round.diagnostic;
  const orcamento = deepGet(diagnostic.answers as Record<string, unknown>, ["blocoPraticas", "investimento"]);
  if (!orcamentoValido(orcamento)) {
    return { tipo: "erro", mensagem: "Falta a resposta sobre o quanto você pode investir. Revise o diagnóstico." };
  }

  const diagnosticInput = formatDiagnosticInput(diagnostic);

  // Negócio do catálogo: o primeiro serviço REVISADO é a base; a adaptação ao caso da pessoa vem junto.
  const conteudo = possibility.ideia ? lerConteudo(possibility.ideia.conteudo) : null;
  const primeiroServico = conteudo
    ? `${conteudo.primeiroServico.oferta} ${conteudo.primeiroServico.plano}\nAdaptação ao caso da pessoa: ${possibility.primeiraValidacao}`
    : possibility.primeiraValidacao;

  let plano;
  try {
    plano = await escreverTextosDoPlanoOpenAI({
      negocio: {
        titulo: possibility.titulo,
        comoFunciona: possibility.comoFunciona,
        porQueCombinaComVoce: possibility.porQueCombinaComVoce,
        primeiroServico,
        pontoDeAtencao: possibility.pontoDeAtencao,
      },
      orcamentoFaixa: orcamento,
      diagnosticInput,
    });
  } catch (err) {
    console.error("Erro ao gerar o plano de ações", err);
    await logDebugError("criar-plano:textosDoPlano", err);
    return { tipo: "erro", mensagem: "Não foi possível montar seu plano agora. Tente de novo em instantes." };
  }

  // Conflito explícito: o orçamento impede o primeiro serviço. Não cria o plano e o negócio sai da lista
  // (dispensado pelo sistema), para a pessoa não repetir a chamada mais cara do app.
  if (plano.encaixe.classificacao === "conflito_explicito") {
    await db.possibility.update({
      where: { id: possibility.id },
      data: { status: "REJEITADA", motivoDispensa: MOTIVO_NAO_CABE, dispensadaEm: new Date() },
    });
    return { tipo: "conflito", aviso: plano.encaixe.explicacao };
  }

  // Só 1 plano fica em execução por vez: o primeiro nasce ativo; os seguintes nascem pausados (a pessoa
  // escolhe quando trocar o ativo).
  const jaTemAtivo = (await db.plan.count({ where: { userId, status: "ATIVO" } })) > 0;

  const acoes = acoesDoPlano(plano);

  const plan = await db.plan.create({
    data: {
      userId,
      possibilityId: possibility.id,
      status: jaTemAtivo ? "PAUSADO" : "ATIVO",
      pausedAt: jaTemAtivo ? new Date() : null,
      investimentoFaixa: orcamento,
      classificacaoEncaixe: plano.encaixe.classificacao,
      resultadoMinimoViavel: plano.resumo.versao_pequena,
      relatorio: { versao: "metas_v1", encaixe: plano.encaixe, resumo: plano.resumo, meta1: plano.meta1 } as Prisma.InputJsonValue,
      trilha: { caminhos: {}, prazos: { "1": somarDias(new Date(), DIAS_DE_PRAZO[1]) } },
      // Colunas de formatos antigos (semanas, horas, estágio), exigidas pelo banco mas sem uso
      // no plano em metas: ficam com valores neutros.
      ttfrResultado: "",
      tempoDisponivelHoras: 0,
      horasNucleoSemana: 0,
      estagioInicial: "NUNCA_FIZ",
      diaCheckin: 0,
      distribuicaoTempo: "AGENDA_VARIAVEL",
      regraSegurancaFinanceira: "NAO_SE_APLICA",
      equilibrioAprenderExecutar: "SISTEMA_RECOMENDA",
      ritmoDesejado: "SISTEMA_RECOMENDA",
      nivelExecucao: NivelExecucao.VALIDACAO,
      ttfrSemanas: 1,
      proporcaoAprendizado: 0,
      duracaoSemanas: 0,
      acoes: {
        create: acoes.map((acao, index) => ({
          sequencia: index + 1,
          meta: acao.meta,
          caminho: acao.caminho,
          nome: acao.nome,
          objetivo: acao.fazer,
          escopoMinimo: acao.pronto,
          marco: MEDALHAS_DAS_METAS[acao.meta],
          orientacoes: { como: acao.como, descobre: acao.descobre, aula: acao.aula } as Prisma.InputJsonValue,
          campos: acao.campos as unknown as Prisma.InputJsonValue,
        })),
      },
    },
  });

  await db.possibility.update({ where: { id: possibility.id }, data: { status: "APROVADA" } });
  return { tipo: "criado", planId: plan.id, ativo: !jaTemAtivo };
}
