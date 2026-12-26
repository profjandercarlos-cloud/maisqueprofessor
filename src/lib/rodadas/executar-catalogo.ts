// Executa uma rodada do catálogo: escolhe, entre as ideias APROVADAS e com ficha, os negócios que
// mais combinam com a pessoa e grava cada um com o texto pessoal escrito para ela. Uma chamada de IA.
// A rodada nasce PENDENTE; aqui vira CONCLUIDO (ou FALHOU). Pode ser chamada de novo sem risco:
// quem não conseguir reivindicar a fase encerra sem fazer nada (ver claimPhase).
import { db } from "@/lib/db";
import { Prisma } from "@/generated/prisma/client";
import { formatDiagnosticInput } from "@/lib/ai-engine/format-diagnostic-input";
import { claimPhase } from "./fase";
import { VERSAO_CAMINHOS } from "./regras";
import {
  escolherNoCatalogoOpenAI,
  validarEscolhas,
  type EscolhaDoCatalogo,
  type FioCondutor,
} from "@/lib/ai-engine/selecao-catalogo-openai";
import {
  colunasDoCartao,
  escreverCartoesOpenAI,
  textosDoCatalogo,
  type TextosDoCartao,
} from "@/lib/ai-engine/cartoes-openai";
import { logDebugError } from "@/lib/debug-error-log";
import { lerConteudo } from "@/lib/ideias/conteudo";
import { lerFicha } from "@/lib/ideias/ficha";
import { negocioDeIdeia } from "@/lib/ideias/para-negocio";
import { deepGet } from "@/lib/wizard/deep-set";
import { filtrarCandidatos, lerCondicoes, type CandidatoDoCatalogo } from "./candidatos";
import { lerMotivos, motivoValido, type MotivoDeDispensa } from "./regras";
import { lerPerfil, preSelecionar } from "./pontuacao";
import { garantirVariedade } from "./variedade";

// Quantas ideias precisam sobrar depois dos filtros para a IA ter o que escolher.
const MINIMO_DE_CANDIDATOS = 12;
// Enquanto o catálogo é pequeno, a IA lê TODAS as ideias que passaram nos filtros (cerca de 50 tokens cada).
// Só quando passa deste limite entra o corte por pontos, com cota por família (ver pontuacao.ts).
export const LIMITE_DE_IDEIAS_PARA_A_IA = 200;
const TAMANHO_DO_CORTE = 100;

export async function carregarCatalogoAprovado(): Promise<(CandidatoDoCatalogo & { conteudo: NonNullable<ReturnType<typeof lerConteudo>> })[]> {
  const ideias = await db.ideiaNegocio.findMany({
    where: { status: "APROVADO", ficha: { not: Prisma.DbNull } },
    select: { id: true, origemId: true, nome: true, ficha: true, conteudo: true },
    orderBy: { ordem: "asc" },
  });
  const out: (CandidatoDoCatalogo & { conteudo: NonNullable<ReturnType<typeof lerConteudo>> })[] = [];
  for (const i of ideias) {
    const ficha = lerFicha(i.ficha);
    const conteudo = lerConteudo(i.conteudo);
    if (ficha && conteudo) {
      const remuneracaoEstimada = conteudo.cincoAnos.simulacao.remuneracaoDono;
      out.push({ origemId: i.origemId, ideiaId: i.id, nome: i.nome, resumo: conteudo.resumo, ficha, conteudo, remuneracaoEstimada });
    }
  }
  return out;
}

// Sem a IA: completa as vagas que a IA não preencheu, pelas capacidades que a pessoa reconheceu.
function completarPorCapacidades(
  faltam: number,
  restantes: CandidatoDoCatalogo[],
  answers: Record<string, unknown>,
): EscolhaDoCatalogo[] {
  const cap = deepGet(answers, ["blocoB", "capacidadesSelecionadas"]);
  const capacidades = new Set(Array.isArray(cap) ? (cap as string[]) : []);
  return [...restantes]
    .map((c) => ({ c, pontos: c.ficha.capacidades.filter((x) => capacidades.has(x)).length }))
    .sort((a, b) => b.pontos - a.pontos)
    .slice(0, faltam)
    .map(({ c }) => ({
      id: c.origemId,
      melhorCombinacao: false,
      baseNoHistorico: "EXPLORATORIO" as const,
    }));
}

export async function executarRodadaDoCatalogo(roundId: string): Promise<void> {
  try {
    const round = await db.generationRound.findUnique({ where: { id: roundId }, include: { diagnostic: true } });
    if (!round || round.tipo !== "CATALOGO" || round.status !== "PENDENTE") return;
    if (!(await claimPhase(roundId, "PENDENTE"))) return;

    const diagnostic = round.diagnostic;
    const answers = diagnostic.answers as Record<string, unknown>;

    const rodadasDoDiagnostico = await db.generationRound.findMany({
      where: { diagnosticId: diagnostic.id },
      include: { possibilities: { select: { ideiaId: true, titulo: true, status: true, motivoDispensa: true, porQueCombinaComVoce: true } } },
    });
    const jaMostrados = rodadasDoDiagnostico.flatMap((r) => r.possibilities);
    const idsJaMostrados = new Set(jaMostrados.map((p) => p.ideiaId).filter((x): x is string => !!x));

    const catalogo = await carregarCatalogoAprovado();
    if (catalogo.length === 0) throw new Error("O catálogo não tem ideias aprovadas com ficha.");
    const jaOferecidas = new Set(catalogo.filter((c) => idsJaMostrados.has(c.ideiaId)).map((c) => c.origemId));

    const motivos = ((round.motivosDaRodada as string[] | null) ?? []).filter(motivoValido) as MotivoDeDispensa[];
    // Dispensados por "retorno baixo": as próximas opções precisam ter estimativa maior que a deles.
    const poucoRetorno = new Set(
      jaMostrados.filter((p) => lerMotivos(p.motivoDispensa).codigos.includes("RETORNO_BAIXO")).map((p) => p.ideiaId),
    );
    const estimativas = catalogo.filter((c) => poucoRetorno.has(c.ideiaId)).map((c) => c.remuneracaoEstimada ?? 0);

    const { candidatos, afrouxouRestricoes } = filtrarCandidatos({
      pisoDeRetorno: estimativas.length > 0 ? Math.max(...estimativas) : null,
      todos: catalogo,
      jaOferecidas,
      condicoes: lerCondicoes(answers),
      motivos,
      minimo: Math.max(MINIMO_DE_CANDIDATOS, round.vagas),
    });
    if (candidatos.length === 0) throw new Error("Não sobrou nenhuma ideia do catálogo para oferecer a esta pessoa.");

    const quantidade = Math.min(round.vagas, candidatos.length);
    const textosDosMotivos = jaMostrados.map((p) => lerMotivos(p.motivoDispensa).texto).filter(Boolean);
    // As ideias que a pessoa manteve: as novas devem ser diferentes ou complementares a elas.
    const mantidas = jaMostrados.filter((p) => p.status !== "REJEITADA").map((p) => p.titulo);

    // Das que passaram nos filtros, a IA lê todas enquanto o catálogo é pequeno; passando do limite, só as de mais pontos.
    const emOrdemDePontos = preSelecionar(candidatos, lerPerfil(answers), candidatos.length).map((x) => x.candidato);
    const lidasPelaIA = candidatos.length <= LIMITE_DE_IDEIAS_PARA_A_IA ? candidatos : preSelecionar(candidatos, lerPerfil(answers), TAMANHO_DO_CORTE).map((x) => x.candidato);

    // O fio condutor é identificado na primeira rodada e vale para as seguintes (a troca de ideias não o muda).
    const fioAnterior = rodadasDoDiagnostico
      .filter((r) => r.id !== roundId && r.macroNicho)
      .map((r) => r.macroNicho as unknown as FioCondutor)
      .find((f) => f && typeof f.nome === "string") ?? null;

    const selecao = await escolherNoCatalogoOpenAI({
      perfilDaPessoa: formatDiagnosticInput(diagnostic),
      candidatos: lidasPelaIA,
      quantidade,
      guardados: mantidas,
      motivos,
      textosDosMotivos,
      afrouxouRestricoes,
      fioJaIdentificado: fioAnterior,
    });
    const fioCondutor = selecao.fio;
    let escolhas = validarEscolhas(selecao.escolhas, lidasPelaIA, quantidade);

    if (escolhas.length < quantidade) {
      const usados = new Set(escolhas.map((e) => e.id));
      const extras = completarPorCapacidades(
        quantidade - escolhas.length,
        lidasPelaIA.filter((c) => !usados.has(c.origemId)),
        answers,
      );
      escolhas = [...escolhas, ...extras];
      if (!escolhas.some((e) => e.melhorCombinacao) && escolhas[0]) escolhas[0] = { ...escolhas[0], melhorCombinacao: true };
    }

    const porOrigem = new Map(catalogo.map((c) => [c.origemId, c]));

    // O código confere a variedade da lista final; se a IA falhou, troca pela reserva ou pela ideia de mais pontos.
    const familiasMantidas = jaMostrados
      .filter((p) => p.status !== "REJEITADA" && p.ideiaId)
      .map((p) => catalogo.find((c) => c.ideiaId === p.ideiaId)?.ficha.familia)
      .filter((f): f is NonNullable<typeof f> => !!f);
    const variedade = garantirVariedade({
      escolhas,
      candidatos: lidasPelaIA,
      reservas: selecao.reservas,
      restantes: emOrdemDePontos.filter((c) => lidasPelaIA.some((l) => l.origemId === c.origemId)),
      vagas: quantidade,
      familiasMantidas,
    });
    escolhas = variedade.escolhas;
    if (variedade.trocas.length > 0) console.info("executar-catalogo: trocas por variedade", JSON.stringify(variedade.trocas));

    // Segunda etapa: os textos dos cartões, lendo a ficha completa só dos escolhidos.
    const paraEscrever = escolhas.flatMap((e) => {
      const item = porOrigem.get(e.id);
      return item ? [{ id: e.id, nome: item.nome, conteudo: item.conteudo, ficha: item.ficha }] : [];
    });
    let textos: TextosDoCartao[] = [];
    try {
      textos = await escreverCartoesOpenAI({
        perfilDaPessoa: formatDiagnosticInput(diagnostic),
        fio: fioCondutor,
        habilidadesJaUsadas: jaMostrados.filter((p) => p.status !== "REJEITADA").map((p) => p.porQueCombinaComVoce).filter(Boolean),
        negocios: paraEscrever,
      });
    } catch (err) {
      // A escolha já foi feita: sem os textos pessoais, os cartões saem com o texto do catálogo.
      await logDebugError("executar-catalogo:cartoes", err);
    }
    const textoPorId = new Map(textos.map((t) => [t.id, t]));
    await db.$transaction(async (tx) => {
      // Garante que só quem ainda está PENDENTE grava (outra execução concorrente encontra count 0).
      const marcou = await tx.generationRound.updateMany({
        where: { id: roundId, status: "PENDENTE" },
        data: { status: "CONCLUIDO", versaoMotor: VERSAO_CAMINHOS, claimedAt: null, macroNicho: fioCondutor as unknown as Prisma.InputJsonValue },
      });
      if (marcou.count !== 1) return;
      for (const [i, e] of escolhas.entries()) {
        const item = porOrigem.get(e.id);
        if (!item) continue;
        await tx.possibility.create({
          data: {
            ...negocioDeIdeia(item.conteudo),
            roundId,
            ideiaId: item.ideiaId,
            ordemNaRodada: i,
            destaque: e.melhorCombinacao,
            baseNoHistorico: e.baseNoHistorico,
            ...colunasDoCartao(textoPorId.get(e.id) ?? textosDoCatalogo({ id: e.id, nome: item.nome, conteudo: item.conteudo, ficha: item.ficha })),
          },
        });
      }
    });
  } catch (err) {
    console.error("Erro ao escolher os negócios do catálogo", err);
    await logDebugError("executar-catalogo:erro", err);
    await db.generationRound.updateMany({ where: { id: roundId, status: "PENDENTE" }, data: { status: "FALHOU", claimedAt: null } }).catch(() => {});
  }
}
