// Operações do banco de ideias que o administrador usa: criar propostas, desenvolver uma proposta até a
// ideia completa (conteúdo e ficha) e gerar propostas novas com a IA. Ficam aqui, fora das ações do servidor,
// para poderem ser testadas e reaproveitadas.
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { desenvolverIdeiaOpenAI } from "@/lib/ai-engine/desenvolver-ideia-openai";
import { gerarFichaOpenAI } from "@/lib/ai-engine/ficha-openai";
import { proporIdeiasOpenAI, type IdeiaProposta } from "@/lib/ai-engine/gerador-de-ideias-openai";
import { CATEGORIAS_IDEIAS, categoriaDaIdeia } from "./categorias";
import { resumoDaCobertura, resumoPorArea } from "./cobertura";
import { conteudoDoOriginal, conteudoSchema, lerConteudo } from "./conteudo";
import { montarNegocioOriginal, NOTAS_PADRAO, simulacaoFecha, type NotasDaSimulacao } from "./desenvolver";
import { lerFicha } from "./ficha";
import { origemIdDaOrdem, semRepetidas, slugDoNome, slugUnico } from "./proposta";

const json = (v: unknown) => v as Prisma.InputJsonValue;

export const AVISO_SEM_FONTES =
  "Ideia criada pela IA, sem fontes de mercado verificadas. Os preços, as quantidades e o resultado da simulação são hipóteses e precisam da sua revisão antes de aprovar.";

// Grava propostas novas (só nome e resumo). Repetidas (contra o banco inteiro) são recusadas pelo código.
export async function criarPropostas(propostas: IdeiaProposta[], origem: string): Promise<{ criadas: number; repetidas: number }> {
  const existentes = await db.ideiaNegocio.findMany({ select: { nome: true, slug: true, ordem: true } });
  const novas = semRepetidas(propostas, existentes.map((e) => e.nome));
  const usados = new Set(existentes.map((e) => e.slug));
  let ordem = existentes.reduce((m, e) => Math.max(m, e.ordem), 0);

  for (const p of novas) {
    ordem += 1;
    await db.ideiaNegocio.create({
      data: {
        origemId: origemIdDaOrdem(ordem),
        slug: slugUnico(slugDoNome(p.nome), usados),
        categoria: p.categoria,
        ordem,
        nome: p.nome,
        resumo: p.resumo,
        dados: json({ origem, motivo: p.motivo }),
        conteudo: json({}),
        status: "PROPOSTA",
      },
    });
  }
  return { criadas: novas.length, repetidas: propostas.length - novas.length };
}

async function exemploDaArea(categoria: string): Promise<unknown> {
  const ex = await db.ideiaNegocio.findFirst({ where: { categoria, status: "APROVADO" }, orderBy: { ordem: "asc" }, select: { dados: true } });
  if (!ex) return undefined;
  const { fontes: _f, fontes_ids: _i, ...resto } = (ex.dados ?? {}) as Record<string, unknown>;
  void _f;
  void _i;
  return resto;
}

async function notasDeReferencia(): Promise<NotasDaSimulacao> {
  const ex = await db.ideiaNegocio.findFirst({ where: { status: "APROVADO" }, select: { conteudo: true } });
  const c = ex ? lerConteudo(ex.conteudo) : null;
  if (!c) return NOTAS_PADRAO;
  return {
    nota_tributos: c.cincoAnos.simulacao.notaTributos || NOTAS_PADRAO.nota_tributos,
    nota_interpretacao: c.cincoAnos.simulacao.notaInterpretacao || NOTAS_PADRAO.nota_interpretacao,
    destinacao_resultado_no_modelo: c.cincoAnos.simulacao.destinacao || NOTAS_PADRAO.destinacao_resultado_no_modelo,
  };
}

// Proposta -> ideia completa pendente de revisão (conteúdo + ficha). Até 2 tentativas se as contas não fecharem.
export async function desenvolverProposta(id: string): Promise<void> {
  const ideia = await db.ideiaNegocio.findUnique({ where: { id } });
  if (!ideia) throw new Error("Ideia não encontrada.");
  if (ideia.status !== "PROPOSTA") throw new Error("Esta ideia já foi desenvolvida.");
  const area = categoriaDaIdeia(ideia.categoria);
  if (!area) throw new Error("Área desconhecida.");

  const motivo = (ideia.dados as { motivo?: string } | null)?.motivo;
  const [exemplo, notas] = await Promise.all([exemploDaArea(ideia.categoria), notasDeReferencia()]);

  let aviso: string | undefined;
  for (let tentativa = 1; tentativa <= 2; tentativa++) {
    const d = await desenvolverIdeiaOpenAI({
      nome: ideia.nome,
      resumo: ideia.resumo,
      area: { nome: area.nome, descricao: area.descricao },
      motivo,
      exemplo,
      avisoDaTentativaAnterior: aviso,
    });
    const original = montarNegocioOriginal({
      id: ideia.origemId,
      slug: ideia.slug,
      categoria: ideia.categoria,
      ordem: ideia.ordem,
      nome: ideia.nome,
      resumo: ideia.resumo,
      d,
      notas,
    });
    if (!simulacaoFecha(original)) {
      aviso = "Na tentativa anterior o faturamento não cobriu os custos e a remuneração do proprietário. O faturamento mensal precisa ser maior que a soma dos custos mais a remuneração, com sobra pequena e positiva.";
      continue;
    }
    const conteudo = conteudoDoOriginal(original);
    if (!conteudoSchema.safeParse(conteudo).success) throw new Error("O conteúdo montado ficou inválido.");

    await db.ideiaNegocio.update({
      where: { id },
      data: {
        dados: json({ ...original, fontes: [], origem: "gerada_por_ia", aviso: AVISO_SEM_FONTES, motivo }),
        conteudo: json(conteudo),
        resumo: conteudo.resumo,
        status: "PENDENTE_REVISAO",
        conteudoEditadoEm: null,
      },
    });
    const ficha = await gerarFichaOpenAI({ categoria: area.nome, conteudo, fontes: 0 });
    await db.ideiaNegocio.update({ where: { id }, data: { ficha: json(ficha), fichaRevisadaEm: null } });
    return;
  }
  throw new Error("As contas da simulação não fecharam depois de 2 tentativas.");
}

// Gera propostas novas com a IA e grava as que não repetem o banco.
export async function gerarPropostasComIA(args: {
  quantidade: number;
  categoria: string | null;
  foco: string;
  priorizarLacunas: boolean;
}): Promise<{ criadas: number; repetidas: number }> {
  const todas = await db.ideiaNegocio.findMany({ select: { nome: true, status: true, ficha: true, categoria: true } });
  const areasEmUso = CATEGORIAS_IDEIAS.filter((c) => todas.some((i) => i.categoria === c.id));
  const fichas = todas.filter((i) => i.status === "APROVADO").flatMap((i) => (lerFicha(i.ficha) ? [lerFicha(i.ficha)!] : []));
  const existentes = todas.map((i) => i.nome);

  // Pede um pouco a mais para sobrar o número pedido depois de tirar as repetidas.
  const propostas = await proporIdeiasOpenAI({
    quantidade: Math.min(args.quantidade + 2, 12),
    categoria: args.categoria,
    areasDisponiveis: areasEmUso.map((c) => c.id),
    foco: args.foco,
    existentes,
    lacunas: args.priorizarLacunas ? `${resumoPorArea(todas, areasEmUso)}\n${resumoDaCobertura(fichas)}` : "",
  });
  const recebidas = semRepetidas(propostas, existentes);
  return criarPropostas(recebidas.slice(0, args.quantidade), "gerador");
}
