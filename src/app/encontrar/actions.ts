"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { db } from "@/lib/db";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { criarPlanoDoNegocio } from "@/lib/plano/criar-plano";
import { executarRodadaDoCatalogo } from "@/lib/rodadas/executar-catalogo";
import { carregarFluxo } from "@/lib/rodadas/fluxo";
import {
  NEGOCIOS_POR_RODADA,
  RODADA_DA_TROCA,
  RODADA_DO_CATALOGO,
  codificarMotivos,
  motivoValido,
  podeTrocar,
  type MotivoDeDispensa,
} from "@/lib/rodadas/regras";

const VOLTAR = "/encontrar";

// Primeira rodada: sai da tela de conferência do diagnóstico. 5 ideias do catálogo.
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

// Trocar ideias (uma vez): a pessoa marca quais quer trocar e o motivo de cada uma. Só essas saem da lista
// e só o mesmo número de ideias novas é escolhido, sem repetir nenhuma que ela já viu. As mantidas ficam.
export async function trocarIdeias(formData: FormData) {
  const user = await requireActiveAccess();
  const fluxo = await carregarFluxo(user.id);
  if (!fluxo.diagnostic || !fluxo.podeTrocar || fluxo.rodadaEmGeracao) redirect(VOLTAR);

  const marcadas = new Set(formData.getAll("trocar").map(String));
  const escolhidas = fluxo.visiveis.filter((n) => marcadas.has(n.id) && podeTrocar({ id: n.id, status: n.status, temPlano: n.plan !== null }));
  if (escolhidas.length === 0) redirect(`${VOLTAR}/trocar?erro=${encodeURIComponent("Marque pelo menos uma ideia para trocar.")}`);

  const motivosPorIdeia = new Map<string, { motivos: MotivoDeDispensa[]; texto: string }>();
  for (const n of escolhidas) {
    const motivos = formData.getAll(`motivo_${n.id}`).map(String).filter(motivoValido);
    if (motivos.length === 0) {
      redirect(`${VOLTAR}/trocar?erro=${encodeURIComponent(`Diga o motivo da troca de "${n.titulo}".`)}`);
    }
    motivosPorIdeia.set(n.id, { motivos, texto: String(formData.get(`texto_${n.id}`) ?? "") });
  }

  const todosOsMotivos = [...new Set([...motivosPorIdeia.values()].flatMap((m) => m.motivos))];
  const round = await db.$transaction(async (tx) => {
    const agora = new Date();
    for (const n of escolhidas) {
      const m = motivosPorIdeia.get(n.id)!;
      await tx.possibility.update({
        where: { id: n.id },
        data: { status: "REJEITADA", motivoDispensa: codificarMotivos(m.motivos, m.texto), dispensadaEm: agora },
      });
    }
    return tx.generationRound.create({
      data: {
        diagnosticId: fluxo.diagnostic!.id,
        roundNumber: RODADA_DA_TROCA,
        tipo: "CATALOGO",
        vagas: escolhidas.length,
        motivosDaRodada: todosOsMotivos,
        status: "PENDENTE",
      },
    });
  });
  after(() => executarRodadaDoCatalogo(round.id));
  redirect(VOLTAR);
}

// "Começar com esta ideia": monta o plano de ações (1 a 2 minutos) e abre o plano.
export async function comecarNegocio(possibilityId: string) {
  const user = await requireActiveAccess();
  const r = await criarPlanoDoNegocio(user.id, possibilityId);
  if (r.tipo === "criado") redirect(`/planos/${r.planId}?novo=${r.ativo ? "1" : "pausado"}`);
  if (r.tipo === "ja_existe") redirect(`/planos/${r.planId}`);
  if (r.tipo === "conflito") redirect(`${VOLTAR}?conflito=${encodeURIComponent(r.aviso)}`);
  redirect(`${VOLTAR}?erro=${encodeURIComponent(r.mensagem)}`);
}

// Se a escolha das ideias falhou por erro técnico, tenta a mesma rodada de novo.
export async function repetirRodadaQueFalhou(roundId: string) {
  const user = await requireActiveAccess();
  const round = await db.generationRound.findUnique({
    where: { id: roundId },
    include: { diagnostic: { select: { userId: true } } },
  });
  if (!round || round.diagnostic.userId !== user.id || round.status !== "FALHOU") redirect(VOLTAR);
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
