"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { unstable_rethrow } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth/require-active-access";
import { logDebugError } from "@/lib/debug-error-log";
import { reescreverIdeiaOpenAI } from "@/lib/ai-engine/ideias-openai";
import { gerarFichaOpenAI } from "@/lib/ai-engine/ficha-openai";
import { categoriaDaIdeia, categoriaValida } from "@/lib/ideias/categorias";
import { FICHA_FORMATO, FICHA_VERSAO, evidenciaDasFontes, fichaSchema, lerFicha } from "@/lib/ideias/ficha";
import {
  conteudoDoOriginal,
  lerConteudo,
  negocioOriginalSchema,
  type ConteudoIdeia,
} from "@/lib/ideias/conteudo";
import { ORDENS_DO_TESTE, prepararImportacao } from "@/lib/ideias/importar";
import { desenvolverProposta, gerarPropostasComIA } from "@/lib/ideias/central";
import { Prisma, type CaminhoRendaStatus } from "@/generated/prisma/client";

const comErro = (returnTo: string, msg: string): never =>
  redirect(`${returnTo}?error=${encodeURIComponent(msg)}`);
const comMsg = (returnTo: string, msg: string): never =>
  redirect(`${returnTo}?msg=${encodeURIComponent(msg)}`);

function atualizarTelas(returnTo: string, slug?: string) {
  void slug;
  revalidatePath("/admin/pequenos-negocios");
  revalidatePath(returnTo);
}

const json = (v: unknown) => v as Prisma.InputJsonValue;

// Aprovar / deixar pendente / rejeitar. A observação digitada vira a nota de
// revisão (motivo) ao deixar pendente ou rejeitar; ao aprovar, a nota é limpa.
export async function revisarIdeia(
  returnTo: string,
  id: string,
  novoStatus: CaminhoRendaStatus,
  formData: FormData,
) {
  await requireAdmin();
  const nota = String(formData.get("observacao") ?? "").trim();

  const atual = await db.ideiaNegocio.findUnique({ where: { id }, select: { conteudo: true } });
  const semConteudo = !atual || !lerConteudo(atual.conteudo);
  if (semConteudo && (novoStatus === "APROVADO" || novoStatus === "PENDENTE_REVISAO")) {
    comErro(returnTo, "Esta ideia ainda é só uma proposta: desenvolva-a antes de aprovar.");
  }
  if (!semConteudo && novoStatus === "PROPOSTA") comErro(returnTo, "Esta ideia já foi desenvolvida e não volta a ser proposta.");

  const ideia = await db.ideiaNegocio.update({
    where: { id },
    data: { status: novoStatus, notaRevisao: novoStatus === "APROVADO" ? null : nota || null },
    select: { slug: true },
  });

  atualizarTelas(returnTo, ideia.slug);
  redirect(returnTo);
}

// Ajustar: a IA recebe o conteúdo atual e a observação e muda só o que ela pede.
// Regenerar: a IA reescreve os textos a partir do original (a observação orienta).
// Reverter: volta ao texto do arquivo, sem IA.
export async function ajustarIdeia(returnTo: string, id: string, formData: FormData) {
  return reescrever(returnTo, id, "ajustar", formData);
}

export async function regenerarIdeia(returnTo: string, id: string, formData: FormData) {
  return reescrever(returnTo, id, "regenerar", formData);
}

async function reescrever(returnTo: string, id: string, modo: "ajustar" | "regenerar", formData: FormData) {
  await requireAdmin();
  const observacao = String(formData.get("observacao") ?? "").trim();

  const ideia = await db.ideiaNegocio.findUnique({ where: { id } });
  if (!ideia) redirect("/admin/pequenos-negocios");

  const original = negocioOriginalSchema.safeParse(ideia.dados);
  if (!original.success) comErro(returnTo, "Os dados originais desta ideia estão inválidos.");
  const base = conteudoDoOriginal(original.data!);

  let conteudoAtual: ConteudoIdeia | undefined;
  if (modo === "ajustar") {
    conteudoAtual = lerConteudo(ideia.conteudo) ?? undefined;
    if (!conteudoAtual) comErro(returnTo, "Não há conteúdo válido para ajustar. Use “Regenerar do zero”.");
    if (!observacao) comErro(returnTo, "Escreva na observação o que deve mudar. Sem ela não há o que ajustar.");
  }

  try {
    const novo = await reescreverIdeiaOpenAI({ dados: ideia.dados, base, conteudoAtual, observacao: observacao || undefined });
    await db.ideiaNegocio.update({
      where: { id },
      data: { conteudo: json(novo), resumo: novo.resumo, conteudoEditadoEm: new Date() },
    });
  } catch (err) {
    console.error("reescrever ideia", err);
    await logDebugError(`admin:${modo}Ideia`, err);
    comErro(returnTo, "Não foi possível gerar o texto agora. Tente de novo.");
  }

  atualizarTelas(returnTo, ideia.slug);
  redirect(returnTo);
}

export async function reverterIdeia(returnTo: string, id: string) {
  await requireAdmin();
  const ideia = await db.ideiaNegocio.findUnique({ where: { id } });
  if (!ideia) redirect("/admin/pequenos-negocios");

  const original = negocioOriginalSchema.safeParse(ideia.dados);
  if (!original.success) comErro(returnTo, "Os dados originais desta ideia estão inválidos.");
  const conteudo = conteudoDoOriginal(original.data!);

  await db.ideiaNegocio.update({
    where: { id },
    data: { conteudo: json(conteudo), resumo: conteudo.resumo, conteudoEditadoEm: null },
  });

  atualizarTelas(returnTo, ideia.slug);
  redirect(returnTo);
}

// Importa o repositório de src/data/repositorio-ideias.json.
//  - "teste": só 5 ideias (de 5 categorias), para conferir o resultado;
//  - "todos": as 105 e, quando todas estão no banco, APAGA os negócios antigos
//    (autorizado pelo dono do produto). Ideias já importadas nunca são
//    sobrescritas, para não perder ajustes feitos na revisão.
// Se o arquivo tiver qualquer erro, nada é importado nem apagado.
export async function importarRepositorio(returnTo: string, modo: "teste" | "todos") {
  await requireAdmin();

  const repositorio = (await import("@/data/repositorio-ideias.json")).default;
  const relatorio = prepararImportacao(repositorio);
  if (relatorio.erros.length > 0) {
    comErro(returnTo, `O arquivo tem ${relatorio.erros.length} problema(s): ${relatorio.erros.slice(0, 3).join("; ")}`);
  }

  const alvo = modo === "teste" ? relatorio.ideias.filter((i) => ORDENS_DO_TESTE.includes(i.ordem)) : relatorio.ideias;
  const existentes = new Set((await db.ideiaNegocio.findMany({ select: { origemId: true } })).map((x) => x.origemId));
  const novas = alvo.filter((i) => !existentes.has(i.origemId));

  if (novas.length > 0) {
    await db.ideiaNegocio.createMany({
      data: novas.map((i) => ({ ...i, dados: json(i.dados), conteudo: json(i.conteudo) })),
    });
  }

  let msg = `${novas.length} ideia(s) importada(s) como pendente(s); ${alvo.length - novas.length} já existia(m).`;

  if (modo === "todos") {
    const total = await db.ideiaNegocio.count();
    if (total >= relatorio.total) {
      // Só apaga o repositório antigo depois de confirmar que os 105 novos estão no banco.
      const antigos = await db.pequenoNegocio.deleteMany({});
      await db.subcategoriaNegocio.deleteMany({});
      msg += ` Os ${antigos.count} negócios antigos foram apagados.`;
    } else {
      msg += " Os antigos NÃO foram apagados porque nem todas as ideias novas estão no banco.";
    }
  }

  atualizarTelas(returnTo);
  comMsg(returnTo, msg);
}

// ---------------------------------------------------------------------------
// Ficha de compatibilidade (usada pelo seletor do diagnóstico; nunca vista pelo professor)
// ---------------------------------------------------------------------------

async function gerarEGravarFicha(id: string): Promise<void> {
  const ideia = await db.ideiaNegocio.findUnique({ where: { id }, select: { categoria: true, conteudo: true, dados: true } });
  if (!ideia) throw new Error("Ideia não encontrada.");
  const conteudo = lerConteudo(ideia.conteudo);
  if (!conteudo) throw new Error("O conteúdo desta ideia está inválido.");
  const fontes = (ideia.dados as { fontes?: unknown } | null)?.fontes;
  const ficha = await gerarFichaOpenAI({
    categoria: categoriaDaIdeia(ideia.categoria)?.nome ?? ideia.categoria,
    conteudo,
    fontes: Array.isArray(fontes) ? fontes.length : 0,
  });
  // Ficha nova da IA: ainda não revisada.
  await db.ideiaNegocio.update({ where: { id }, data: { ficha: json(ficha), fichaRevisadaEm: null } });
}

export async function gerarFichaIdeia(returnTo: string, id: string) {
  await requireAdmin();
  try {
    await gerarEGravarFicha(id);
  } catch (err) {
    await logDebugError("admin:gerarFichaIdeia", err);
    comErro(returnTo, "Não foi possível gerar a ficha agora. Tente de novo em instantes.");
  }
  atualizarTelas(returnTo);
  comMsg(returnTo, "Ficha gerada pela IA. Revise os campos e confirme.");
}

// Gera as fichas de todas as ideias que ainda não têm (as que já têm nunca são sobrescritas).
// Em lotes pequenos em paralelo; se o tempo da função acabar, basta clicar de novo.
export async function gerarFichasFaltantes(returnTo: string) {
  await requireAdmin();
  // Sem ficha, ou com ficha no formato antigo. Ficha válida (inclusive a já revisada) nunca é sobrescrita.
  const candidatas = await db.ideiaNegocio.findMany({ where: { status: { not: "PROPOSTA" } }, select: { id: true, ficha: true }, orderBy: { ordem: "asc" } });
  const faltantes = candidatas.filter((i) => !lerFicha(i.ficha));
  let ok = 0;
  let falhas = 0;
  const LOTE = 6;
  const inicio = Date.now();
  for (let i = 0; i < faltantes.length; i += LOTE) {
    if (Date.now() - inicio > 240_000) break; // deixa folga antes do limite da função (300s)
    const resultados = await Promise.allSettled(faltantes.slice(i, i + LOTE).map((f) => gerarEGravarFicha(f.id)));
    for (const r of resultados) {
      if (r.status === "fulfilled") ok++;
      else {
        falhas++;
        await logDebugError("admin:gerarFichasFaltantes", r.reason);
      }
    }
  }
  const restam = Math.max(faltantes.length - ok, 0);
  atualizarTelas(returnTo);
  comMsg(
    returnTo,
    `${ok} ficha(s) gerada(s)${falhas ? `, ${falhas} falharam` : ""}.${restam > 0 ? ` Ainda faltam ${restam}: clique de novo para continuar.` : " Todas as ideias têm ficha."}`,
  );
}

const lista = (fd: FormData, nome: string) => fd.getAll(nome).map(String);

// Confirma (ou corrige) a ficha: grava o que o admin viu no formulário e marca como revisada.
export async function salvarFichaIdeia(returnTo: string, id: string, formData: FormData) {
  await requireAdmin();
  const num = (n: string) => Number(String(formData.get(n) ?? "").replace(",", "."));
  const atual = await db.ideiaNegocio.findUnique({ where: { id }, select: { dados: true } });
  const fontes = (atual?.dados as { fontes?: unknown } | null)?.fontes;
  const texto = (n: string) => String(formData.get(n) ?? "");
  const candidata = {
    versao: FICHA_VERSAO,
    formato: FICHA_FORMATO,
    familia: String(formData.get("familia") ?? ""),
    clienteTipico: String(formData.get("clienteTipico") ?? ""),
    formatoEntrega: String(formData.get("formatoEntrega") ?? ""),
    capacidades: lista(formData, "capacidades"),
    areasParaAprender: lista(formData, "areasParaAprender"),
    exigeVender: String(formData.get("exigeVender") ?? ""),
    exigeAparecer: String(formData.get("exigeAparecer") ?? ""),
    barreiraTecnica: String(formData.get("barreiraTecnica") ?? ""),
    investimentoInicial: String(formData.get("investimentoInicial") ?? ""),
    horasSemanaInicio: { minimo: num("horasMin"), maximo: num("horasMax") },
    horasRitmoNormal: { minimo: num("ritmoMin"), maximo: num("ritmoMax") },
    exigeOutroIdioma: formData.get("exigeOutroIdioma") === "on",
    distanciaDaEducacao: String(formData.get("distanciaDaEducacao") ?? ""),
    dificuldadeParaIniciante: String(formData.get("dificuldadeParaIniciante") ?? ""),
    especialidadesRelacionadas: String(formData.get("especialidadesRelacionadas") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
    perfilCompacto: String(formData.get("perfilCompacto") ?? "").trim(),
    comoGanha: [...new Set([String(formData.get("ganha1") ?? ""), String(formData.get("ganha2") ?? "")].filter(Boolean))],
    recorrencia: texto("recorrencia"),
    semanasAtePrimeiraReceita: texto("semanasAtePrimeiraReceita"),
    canaisDoPrimeiroCliente: lista(formData, "canaisDoPrimeiroCliente"),
    disciplinasQueAjudam: lista(formData, "disciplinasQueAjudam"),
    formalizacao: texto("formalizacao"),
    dependenciaDeLugar: texto("dependenciaDeLugar"),
    evidenciaDeDemanda: evidenciaDasFontes(Array.isArray(fontes) ? fontes.length : 0),
  };
  const r = fichaSchema.safeParse(candidata);
  if (!r.success) {
    comErro(returnTo, `A ficha tem campo inválido: ${r.error.issues.slice(0, 2).map((i) => i.path.join(".")).join(", ")}.`);
    return;
  }
  const { horasSemanaInicio: p, horasRitmoNormal: n } = r.data;
  if (p.minimo > p.maximo || n.minimo > n.maximo) {
    comErro(returnTo, "Nas horas por semana, o mínimo não pode ser maior que o máximo.");
    return;
  }
  await db.ideiaNegocio.update({ where: { id }, data: { ficha: json(r.data), fichaRevisadaEm: new Date() } });
  atualizarTelas(returnTo);
  comMsg(returnTo, "Ficha confirmada como revisada.");
}

// ---------------------------------------------------------------------------
// Central de ideias: gerar propostas novas e desenvolver as propostas
// ---------------------------------------------------------------------------

// Pede à IA ideias novas (só nome e resumo) e grava as que não repetem o banco, como PROPOSTA.
export async function gerarNovasIdeias(returnTo: string, formData: FormData) {
  await requireAdmin();
  const area = String(formData.get("area") ?? "");
  const quantidade = Math.min(Math.max(Math.round(Number(formData.get("quantidade")) || 5), 1), 10);
  const foco = String(formData.get("foco") ?? "").slice(0, 400);
  const priorizarLacunas = formData.get("lacunas") === "on";

  try {
    const r = await gerarPropostasComIA({
      quantidade,
      categoria: categoriaValida(area) ? area : null,
      foco,
      priorizarLacunas,
    });
    atualizarTelas(returnTo);
    comMsg(
      returnTo,
      r.criadas === 0
        ? "A IA só sugeriu ideias parecidas com as que já existem. Tente outro foco ou outra área."
        : `${r.criadas} ideia(s) nova(s) entraram como proposta${r.repetidas ? ` (${r.repetidas} repetida(s) descartada(s))` : ""}. Decida quais desenvolver.`,
    );
  } catch (err) {
    unstable_rethrow(err);
    await logDebugError("admin:gerarNovasIdeias", err);
    comErro(returnTo, "Não foi possível gerar as ideias agora. Tente de novo em instantes.");
  }
}

// Desenvolve até 3 propostas por vez (cada uma leva cerca de 1 minuto; rodam juntas).
export async function desenvolverIdeias(returnTo: string, formData: FormData) {
  await requireAdmin();
  const ids = [...new Set(formData.getAll("ideia").map(String))];
  if (ids.length === 0) comErro(returnTo, "Marque pelo menos uma proposta para desenvolver.");
  const doLote = ids.slice(0, 3);

  const resultados = await Promise.allSettled(doLote.map((id) => desenvolverProposta(id)));
  let ok = 0;
  for (const r of resultados) {
    if (r.status === "fulfilled") ok++;
    else await logDebugError("admin:desenvolverIdeias", r.reason);
  }
  atualizarTelas(returnTo);
  const falhas = doLote.length - ok;
  const sobraram = ids.length - doLote.length;
  comMsg(
    returnTo,
    `${ok} ideia(s) desenvolvida(s) e agora pendentes de revisão${falhas ? `; ${falhas} falharam, tente de novo` : ""}${sobraram ? `. ${sobraram} marcada(s) ficaram para a próxima vez (o limite é 3 por vez).` : "."}`,
  );
}

// Desenvolve uma proposta só (o botão da linha).
export async function desenvolverUmaIdeia(returnTo: string, id: string) {
  await requireAdmin();
  try {
    await desenvolverProposta(id);
  } catch (err) {
    await logDebugError("admin:desenvolverUmaIdeia", err);
    comErro(returnTo, "Não foi possível desenvolver esta ideia agora. Tente de novo em instantes.");
  }
  atualizarTelas(returnTo);
  comMsg(returnTo, "Ideia desenvolvida: agora está pendente de revisão.");
}

// ---------------------------------------------------------------------------
// Excluir de vez as ideias rejeitadas
// ---------------------------------------------------------------------------

// Uma ideia que já foi oferecida a algum professor ou favoritada NÃO pode ser apagada: o negócio dele (e o
// plano, se houver) está ligado a ela e seria apagado junto. Essas ficam como rejeitadas.
async function idsComHistorico(ids: string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const [ofertas, favoritos] = await Promise.all([
    db.possibility.findMany({ where: { ideiaId: { in: ids } }, select: { ideiaId: true } }),
    db.ideiaFavorita.findMany({ where: { ideiaId: { in: ids } }, select: { ideiaId: true } }),
  ]);
  return new Set([...ofertas, ...favoritos].flatMap((x) => (x.ideiaId ? [x.ideiaId] : [])));
}

export async function excluirIdeiaRejeitada(returnTo: string, id: string) {
  await requireAdmin();
  const ideia = await db.ideiaNegocio.findUnique({ where: { id }, select: { nome: true, status: true } });
  if (!ideia) comErro(returnTo, "Essa ideia não existe mais.");
  if (ideia!.status !== "REJEITADO") comErro(returnTo, "Só dá para excluir ideias rejeitadas. Rejeite a ideia primeiro.");
  if ((await idsComHistorico([id])).has(id)) {
    comErro(returnTo, "Esta ideia já foi oferecida ou favoritada por professores e não pode ser excluída. Deixe-a como rejeitada.");
  }
  await db.ideiaNegocio.delete({ where: { id } });
  atualizarTelas(returnTo);
  comMsg(returnTo, `"${ideia!.nome}" foi excluída de vez.`);
}

export async function excluirTodasAsRejeitadas(returnTo: string) {
  await requireAdmin();
  const rejeitadas = await db.ideiaNegocio.findMany({ where: { status: "REJEITADO" }, select: { id: true } });
  const comHistorico = await idsComHistorico(rejeitadas.map((r) => r.id));
  const apagaveis = rejeitadas.map((r) => r.id).filter((id) => !comHistorico.has(id));
  // Só apaga o que ainda está rejeitado no momento da exclusão (outra aba pode ter mudado o status).
  const r = apagaveis.length > 0 ? await db.ideiaNegocio.deleteMany({ where: { id: { in: apagaveis }, status: "REJEITADO" } }) : { count: 0 };
  atualizarTelas(returnTo);
  comMsg(
    returnTo,
    r.count === 0 && comHistorico.size === 0
      ? "Não havia ideias rejeitadas para excluir."
      : `${r.count} ideia(s) rejeitada(s) excluída(s) de vez.${comHistorico.size > 0 ? ` ${comHistorico.size} ficaram porque já foram oferecidas a professores.` : ""}`,
  );
}
