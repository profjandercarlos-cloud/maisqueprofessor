"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { db } from "@/lib/db";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { getResumeSlug } from "@/lib/diagnostico/steps";
import { executarRodadaDoCatalogo } from "@/lib/rodadas/executar-catalogo";
import { carregarFluxo } from "@/lib/rodadas/fluxo";
import {
  motivoValido,
  motivosParaProximaRodada,
  podeDispensar,
  podeGuardar,
  type NegocioDoFluxo,
} from "@/lib/rodadas/vagas";

const VOLTAR = "/planos";

// Só mexe em negócio que veio de uma rodada do diagnóstico desta pessoa.
async function negocioDaPessoa(userId: string, possibilityId: string) {
  const p = await db.possibility.findUnique({
    where: { id: possibilityId },
    include: { round: { include: { diagnostic: { select: { userId: true } } } }, plan: { select: { id: true } } },
  });
  if (!p?.round || p.round.diagnostic.userId !== userId) return null;
  const fluxo: NegocioDoFluxo = {
    id: p.id,
    status: p.status,
    temPlano: p.plan !== null,
    roundNumber: p.round.roundNumber,
    ordemNaRodada: p.ordemNaRodada,
    destaque: p.destaque,
  };
  return { ...p, fluxo };
}

// Primeira rodada: sai da tela de conferência do diagnóstico. 3 negócios do catálogo.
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
    data: { diagnosticId: diagnostic.id, roundNumber: 1, tipo: "CATALOGO", vagas: 3, status: "PENDENTE" },
  });
  after(() => executarRodadaDoCatalogo(round.id));
  redirect(VOLTAR);
}

// "Gostei": o negócio fica guardado na vaga.
export async function guardarNegocio(possibilityId: string) {
  const user = await requireActiveAccess();
  const p = await negocioDaPessoa(user.id, possibilityId);
  if (p && podeGuardar(p.fluxo)) {
    await db.possibility.update({ where: { id: possibilityId }, data: { status: "APROVADA" } });
  }
  redirect(VOLTAR);
}

// "Não é para mim": some para a pessoa e fica registrado com o motivo. Negócio com plano não sai.
export async function dispensarNegocio(possibilityId: string, formData: FormData) {
  const user = await requireActiveAccess();
  const motivo = String(formData.get("motivo") ?? "");
  const p = await negocioDaPessoa(user.id, possibilityId);
  if (!p || !motivoValido(motivo)) redirect(`${VOLTAR}?erro=motivo`);

  if (podeDispensar(p.fluxo)) {
    await db.possibility.update({
      where: { id: possibilityId },
      data: { status: "REJEITADA", motivoDispensa: motivo, dispensadaEm: new Date() },
    });
  }
  redirect(VOLTAR);
}

// "Buscar outras opções": a próxima rodada, só para as vagas livres.
export async function buscarOutrasOpcoes() {
  const user = await requireActiveAccess();
  const fluxo = await carregarFluxo(user.id);
  if (!fluxo.diagnostic || !fluxo.proxima) redirect(VOLTAR);
  const proxima = fluxo.proxima;

  if (proxima.tipo === "LIVRE") {
    // A criação livre precisa das respostas extras (Bloco B); depois dela a rodada é gerada.
    if (proxima.precisaDoBlocoB) {
      const slug = getResumeSlug(fluxo.diagnostic.intention, fluxo.diagnostic.answers as Record<string, unknown>, "B");
      redirect(slug === "concluido" ? "/diagnostico/aprofundado" : `/diagnostico/${slug}`);
    }
    redirect("/diagnostico/aprofundado");
  }

  const motivos = motivosParaProximaRodada(fluxo.todos);
  const round = await db.generationRound.create({
    data: {
      diagnosticId: fluxo.diagnostic.id,
      roundNumber: proxima.numero,
      tipo: "CATALOGO",
      vagas: proxima.quantidade,
      motivosDaRodada: motivos,
      status: "PENDENTE",
    },
  });
  after(() => executarRodadaDoCatalogo(round.id));
  redirect(VOLTAR);
}

// Se a geração falhou por erro técnico, tenta a mesma rodada de novo (não gasta a vez da pessoa).
export async function repetirRodadaQueFalhou(roundId: string) {
  const user = await requireActiveAccess();
  const round = await db.generationRound.findUnique({ where: { id: roundId }, include: { diagnostic: { select: { userId: true } } } });
  if (!round || round.diagnostic.userId !== user.id || round.status !== "FALHOU" || round.tipo !== "CATALOGO") redirect(VOLTAR);
  await db.generationRound.update({ where: { id: roundId }, data: { status: "PENDENTE", claimedAt: null } });
  after(() => executarRodadaDoCatalogo(roundId));
  redirect(VOLTAR);
}
