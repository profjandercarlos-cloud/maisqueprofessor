"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { db } from "@/lib/db";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { triggerGenerationStep } from "@/lib/ai-engine/trigger-generation-step";
import { getResumeSlug } from "@/lib/diagnostico/steps";
import { criarPlanoDoNegocio } from "@/lib/plano/criar-plano";
import { executarRodadaDoCatalogo } from "@/lib/rodadas/executar-catalogo";
import { carregarFluxo } from "@/lib/rodadas/fluxo";
import { criarRodadaDeRefino } from "@/lib/rodadas/livre";
import {
  NEGOCIOS_POR_RODADA,
  RODADA_DO_CATALOGO,
  codificarMotivos,
  motivoValido,
  podeArquivar,
  podeRestaurar,
} from "@/lib/rodadas/regras";

const VOLTAR = "/encontrar";

// Só mexe em negócio que veio de uma rodada do diagnóstico desta pessoa.
async function negocioDaPessoa(userId: string, possibilityId: string) {
  const p = await db.possibility.findUnique({
    where: { id: possibilityId },
    include: { round: { include: { diagnostic: { select: { userId: true } } } }, plan: { select: { id: true } } },
  });
  return p?.round && p.round.diagnostic.userId === userId ? p : null;
}

// Primeira rodada: sai da tela de conferência do diagnóstico. 4 negócios do catálogo.
export async function gerarPrimeiraRodada() {
  const user = await requireActiveAccess();
  const diagnostic = await db.diagnostic.findFirst({
    where: { userId: user.id, status: "CONCLUIDO" },
    orderBy: { createdAt: "desc" },
  });
  if (!diagnostic) redirect("/");

  const existente = await db.generationRound.count({ where: { diagnosticId: diagnostic.id } });
  if (existente > 0) redirect(VOLTAR);

  const round = await db.generationRound.create({
    data: {
      diagnosticId: diagnostic.id,
      roundNumber: RODADA_DO_CATALOGO,
      tipo: "CATALOGO",
      vagas: NEGOCIOS_POR_RODADA,
      status: "PENDENTE",
    },
  });
  after(() => executarRodadaDoCatalogo(round.id));
  redirect(VOLTAR);
}

// Arquivar: sai da lista (dá para trazer de volta) e o motivo orienta o refino.
export async function arquivarNegocio(possibilityId: string, formData: FormData) {
  const user = await requireActiveAccess();
  const motivos = formData.getAll("motivo").map(String).filter(motivoValido);
  const texto = String(formData.get("motivo_texto") ?? "");
  const p = await negocioDaPessoa(user.id, possibilityId);
  if (!p) redirect(VOLTAR);
  if (motivos.length === 0) redirect(`/encontrar/${possibilityId}?erro=motivo`);

  if (podeArquivar({ id: p.id, status: p.status, temPlano: p.plan !== null })) {
    await db.possibility.update({
      where: { id: possibilityId },
      data: { status: "REJEITADA", motivoDispensa: codificarMotivos(motivos, texto), dispensadaEm: new Date() },
    });
  }
  redirect(VOLTAR);
}

export async function restaurarNegocio(possibilityId: string) {
  const user = await requireActiveAccess();
  const p = await negocioDaPessoa(user.id, possibilityId);
  if (p && podeRestaurar(p)) {
    await db.possibility.update({ where: { id: possibilityId }, data: { status: "PENDENTE", reabertaEm: new Date() } });
  }
  redirect(VOLTAR);
}

// "Começar este negócio": monta o plano de ações (1 a 2 minutos) e abre o plano.
export async function comecarNegocio(possibilityId: string) {
  const user = await requireActiveAccess();
  const r = await criarPlanoDoNegocio(user.id, possibilityId);
  if (r.tipo === "criado") redirect(`/planos/${r.planId}?novo=1`);
  if (r.tipo === "ja_existe") redirect(`/planos/${r.planId}`);
  if (r.tipo === "conflito") redirect(`${VOLTAR}?conflito=${encodeURIComponent(r.aviso)}`);
  redirect(`${VOLTAR}?erro=${encodeURIComponent(r.mensagem)}`);
}

// "Refinar a busca": primeiro as 6 perguntas; depois a confirmação.
export async function refinarBusca() {
  const user = await requireActiveAccess();
  const fluxo = await carregarFluxo(user.id);
  if (!fluxo.diagnostic || !fluxo.podeRefinar) redirect(VOLTAR);
  if (!fluxo.blocoBRespondido) {
    const slug = getResumeSlug(fluxo.diagnostic.intention, fluxo.diagnostic.answers as Record<string, unknown>, "B");
    if (slug !== "concluido") redirect(`/diagnostico/${slug}`);
  }
  redirect("/diagnostico/aprofundado");
}

export async function iniciarRefino() {
  const user = await requireActiveAccess();
  const roundId = await criarRodadaDeRefino(user.id);
  if (!roundId) redirect(VOLTAR);
  after(() => triggerGenerationStep(roundId));
  redirect(VOLTAR);
}

// Se a geração do catálogo falhou por erro técnico, tenta a mesma rodada de novo.
export async function repetirRodadaQueFalhou(roundId: string) {
  const user = await requireActiveAccess();
  const round = await db.generationRound.findUnique({
    where: { id: roundId },
    include: { diagnostic: { select: { userId: true } } },
  });
  if (!round || round.diagnostic.userId !== user.id || round.status !== "FALHOU" || round.tipo !== "CATALOGO") {
    redirect(VOLTAR);
  }
  await db.generationRound.update({ where: { id: roundId }, data: { status: "PENDENTE", claimedAt: null } });
  after(() => executarRodadaDoCatalogo(roundId));
  redirect(VOLTAR);
}

// Mensagem opcional para a administração, sobre as dificuldades que a pessoa teve.
export async function enviarMensagemAdmin(formData: FormData) {
  const user = await requireActiveAccess();
  const texto = String(formData.get("texto") ?? "").trim().slice(0, 1500);
  if (texto.length < 3) redirect(VOLTAR);
  const diagnostic = await db.diagnostic.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  await db.mensagemAdmin.create({ data: { userId: user.id, diagnosticId: diagnostic?.id ?? null, texto } });
  redirect(`${VOLTAR}?msg=enviada`);
}
