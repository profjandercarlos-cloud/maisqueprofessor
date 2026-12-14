// Cria o plano de ações de UM negócio da pessoa. É o mesmo motor para os dois tipos de negócio:
//   - do catálogo: parte da ficha revisada (o primeiro serviço do catálogo) e a adaptação ao caso dela;
//   - da criação livre: parte do texto que o motor escreveu.
// O orçamento e as horas vêm do diagnóstico (a pessoa não responde mais nada para criar o plano).
// A criação chama a IA e leva de 1 a 2 minutos. Devolve o resultado; quem chama decide o redirecionamento.
import { db } from "@/lib/db";
import { NivelExecucao, type Prisma } from "@/generated/prisma/client";
import { generatePlanoDeAcoesOpenAI } from "@/lib/ai-engine/generate-plano-acoes-openai";
import { generateMapaExecucaoOpenAI, type MapaExecucao } from "@/lib/ai-engine/generate-mapa-execucao-openai";
import { formatDiagnosticInput } from "@/lib/ai-engine/format-diagnostic-input";
import { logDebugError } from "@/lib/debug-error-log";
import { orcamentoValido } from "@/lib/adequacao/orcamento";
import { lerConteudo } from "@/lib/ideias/conteudo";
import { donoDoNegocio } from "@/lib/plano/dono-do-negocio";
import { normalizarMarcos } from "@/lib/plano/marcos";
import { LIMITE_DE_PLANOS, MOTIVO_NAO_CABE } from "@/lib/rodadas/regras";
import { deepGet } from "@/lib/wizard/deep-set";

export type ResultadoDoPlano =
  | { tipo: "criado"; planId: string }
  | { tipo: "ja_existe"; planId: string }
  | { tipo: "conflito"; aviso: string }
  | { tipo: "erro"; mensagem: string };

export async function criarPlanoDoNegocio(userId: string, possibilityId: string): Promise<ResultadoDoPlano> {
  const possibility = await db.possibility.findUnique({
    where: { id: possibilityId },
    include: { round: { include: { diagnostic: true } }, plan: true, ideia: { select: { conteudo: true } } },
  });
  if (!possibility || donoDoNegocio(possibility) !== userId) return { tipo: "erro", mensagem: "Negócio não encontrado." };
  if (possibility.plan) return { tipo: "ja_existe", planId: possibility.plan.id };
  if (possibility.status === "REJEITADA") return { tipo: "erro", mensagem: "Este negócio foi dispensado e não pode ser começado." };
  if (!possibility.round) return { tipo: "erro", mensagem: "Este negócio não está ligado a um diagnóstico." };
  if ((await db.plan.count({ where: { userId } })) >= LIMITE_DE_PLANOS) {
    return { tipo: "erro", mensagem: `Você já criou os ${LIMITE_DE_PLANOS} planos de ações possíveis.` };
  }

  const diagnostic = possibility.round.diagnostic;
  const orcamento = deepGet(diagnostic.answers as Record<string, unknown>, ["blocoPraticas", "investimento"]);
  if (!orcamentoValido(orcamento)) {
    return { tipo: "erro", mensagem: "Falta a resposta sobre o quanto você pode investir. Revise o diagnóstico." };
  }

  const diagnosticInput = formatDiagnosticInput(diagnostic, "AB");

  // O Mapa de Execução (invisível para a pessoa) só é gerado na primeira vez que o negócio é escolhido.
  let mapaExecucao = possibility.mapaExecucao as unknown as MapaExecucao | null;
  if (!mapaExecucao) {
    try {
      mapaExecucao = await generateMapaExecucaoOpenAI({
        diagnosticInput,
        possibility: {
          titulo: possibility.titulo,
          comoFunciona: possibility.comoFunciona,
          porQueCombinaComVoce: possibility.porQueCombinaComVoce,
          comoGerarReceita: possibility.comoGerarReceita,
          primeiraValidacao: possibility.primeiraValidacao,
          pontoDeAtencao: possibility.pontoDeAtencao,
        },
      });
    } catch (err) {
      console.error("Erro ao gerar o Mapa de Execução", err);
      await logDebugError("criar-plano:generateMapaExecucao", err);
      return { tipo: "erro", mensagem: "Não foi possível preparar seu negócio agora. Tente de novo em instantes." };
    }
    await db.possibility.update({
      where: { id: possibility.id },
      data: { mapaExecucao: mapaExecucao as unknown as Prisma.InputJsonValue },
    });
  }

  // Negócio do catálogo: o primeiro serviço REVISADO é a base; a adaptação ao caso da pessoa vem junto.
  const conteudo = possibility.ideia ? lerConteudo(possibility.ideia.conteudo) : null;
  const primeiroServico = conteudo
    ? `${conteudo.primeiroServico.oferta} ${conteudo.primeiroServico.plano}\nAdaptação ao caso da pessoa: ${possibility.primeiraValidacao}`
    : possibility.primeiraValidacao;

  let plano;
  try {
    plano = await generatePlanoDeAcoesOpenAI({
      negocio: {
        titulo: possibility.titulo,
        comoFunciona: possibility.comoFunciona,
        porQueCombinaComVoce: possibility.porQueCombinaComVoce,
        primeiroServico,
        pontoDeAtencao: possibility.pontoDeAtencao,
      },
      mapaExecucao,
      orcamentoFaixa: orcamento,
      diagnosticInput,
    });
  } catch (err) {
    console.error("Erro ao gerar o plano de ações", err);
    await logDebugError("criar-plano:generatePlanoDeAcoes", err);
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

  // Só 1 negócio fica em execução por vez: pausa o que estiver ativo antes de ativar este.
  await db.plan.updateMany({ where: { userId, status: "ATIVO" }, data: { status: "PAUSADO", pausedAt: new Date() } });

  // 5 marcos (medalhas), cada um fechado por uma ação; se a IA errou a lista, ela é refeita aqui.
  const nomeDoMarco = new Map(normalizarMarcos(plano.marcos, plano.acoes.length).map((m) => [m.acao, m.nome]));

  const plan = await db.plan.create({
    data: {
      userId,
      possibilityId: possibility.id,
      investimentoFaixa: orcamento,
      classificacaoEncaixe: plano.encaixe.classificacao,
      resultadoMinimoViavel: plano.resumo.resultado_minimo_viavel,
      ttfrResultado: mapaExecucao.primeiroResultadoObservavel,
      relatorio: { versao: "acoes_v1", encaixe: plano.encaixe, resumo: plano.resumo } as Prisma.InputJsonValue,
      // Colunas do formato antigo (semanas, horas, estágio), exigidas pelo banco mas sem uso
      // nos planos por ações: ficam com valores neutros.
      tempoDisponivelHoras: 0,
      horasNucleoSemana: 0,
      estagioInicial: "NUNCA_FIZ",
      diaCheckin: 0,
      distribuicaoTempo: "AGENDA_VARIAVEL",
      regraSegurancaFinanceira: "NAO_SE_APLICA",
      equilibrioAprenderExecutar: "SISTEMA_RECOMENDA",
      ritmoDesejado: "SISTEMA_RECOMENDA",
      nivelExecucao: NivelExecucao.VALIDACAO,
      ttfrSemanas: Math.max(1, Math.round(mapaExecucao.ttfrBaseSemanas)),
      proporcaoAprendizado: 0,
      duracaoSemanas: 0,
      acoes: {
        create: plano.acoes.map((acao, index) => ({
          sequencia: index + 1,
          nome: acao.nome,
          objetivo: acao.objetivo,
          escopoMinimo: acao.definicao_de_pronto,
          marco: nomeDoMarco.get(index + 1) ?? null,
          orientacoes: {
            comoFazer: acao.como_fazer,
            pontosDeAtencao: acao.pontos_de_atencao,
            errosComuns: acao.erros_comuns,
          } as Prisma.InputJsonValue,
          itens: { create: acao.checklist.map((texto, i) => ({ sequencia: i + 1, texto })) },
        })),
      },
    },
  });

  await db.possibility.update({ where: { id: possibility.id }, data: { status: "APROVADA" } });
  return { tipo: "criado", planId: plan.id };
}
