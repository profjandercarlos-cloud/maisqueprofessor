"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { db } from "@/lib/db";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { getResumeSlug } from "@/lib/diagnostico/steps";
import { triggerGenerationStep } from "@/lib/ai-engine/trigger-generation-step";
import { criarPlanoDoNegocio } from "@/lib/plano/criar-plano";
import { executarRodadaDoCatalogo } from "@/lib/rodadas/executar-catalogo";
import { carregarFluxo } from "@/lib/rodadas/fluxo";
import { criarRodadaLivre, fecharSobrasSeCompleto, reabrirSeNecessario } from "@/lib/rodadas/livre";
import { COOKIE_REFINO_ADIADO } from "@/lib/rodadas/refino";
import {
  MOTIVO_TROCADO_NA_RODADA_FINAL,
  codificarMotivos,
  motivoValido,
  motivosParaProximaRodada,
  podeDispensar,
  podeGuardar,
  podeTrocarPor,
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
    await fecharSobrasSeCompleto(user.id);
  }
  redirect(VOLTAR);
}

// "Não é para mim": some para a pessoa e fica registrado com o motivo. Negócio com plano não sai.
export async function dispensarNegocio(possibilityId: string, formData: FormData) {
  const user = await requireActiveAccess();
  const motivos = formData.getAll("motivo").map(String).filter(motivoValido);
  const texto = String(formData.get("motivo_texto") ?? "");
  const p = await negocioDaPessoa(user.id, possibilityId);
  if (!p || motivos.length === 0) redirect(`${VOLTAR}?erro=motivo`);

  if (podeDispensar(p.fluxo)) {
    await db.possibility.update({
      where: { id: possibilityId },
      data: { status: "REJEITADA", motivoDispensa: codificarMotivos(motivos, texto), dispensadaEm: new Date() },
    });
    // Se a pessoa ficou sem nenhum negócio depois da última rodada, devolvemos os melhores que ela dispensou.
    await reabrirSeNecessario(user.id);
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

// A última busca (criação livre): só depois das perguntas extras (Bloco B).
export async function iniciarRodadaLivre() {
  const user = await requireActiveAccess();
  const roundId = await criarRodadaLivre(user.id);
  if (!roundId) redirect(VOLTAR);
  after(() => triggerGenerationStep(roundId));
  redirect(VOLTAR);
}

// Na última busca, a pessoa pode trocar um negócio que guardou (sem plano) por um dos novos.
export async function trocarPorNovo(novoId: string, formData: FormData) {
  const user = await requireActiveAccess();
  const antigoId = String(formData.get("antigo") ?? "");
  const [novo, antigo] = await Promise.all([negocioDaPessoa(user.id, novoId), negocioDaPessoa(user.id, antigoId)]);
  if (!novo || !antigo) redirect(VOLTAR);

  if (podeTrocarPor({ guardado: antigo.fluxo, novo: novo.fluxo, rodadaDoNovo: novo.fluxo.roundNumber })) {
    await db.$transaction([
      db.possibility.update({
        where: { id: antigoId },
        data: { status: "REJEITADA", motivoDispensa: MOTIVO_TROCADO_NA_RODADA_FINAL, dispensadaEm: new Date() },
      }),
      db.possibility.update({ where: { id: novoId }, data: { status: "APROVADA" } }),
    ]);
    await fecharSobrasSeCompleto(user.id);
  }
  redirect(VOLTAR);
}

// Mensagem opcional para a administração, sobre as dificuldades que a pessoa teve (melhora o produto).
export async function enviarMensagemAdmin(formData: FormData) {
  const user = await requireActiveAccess();
  const texto = String(formData.get("texto") ?? "").trim().slice(0, 1500);
  if (texto.length >= 3) {
    const diagnostic = await db.diagnostic.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { id: true } });
    await db.mensagemAdmin.create({ data: { userId: user.id, diagnosticId: diagnostic?.id ?? null, texto } });
    redirect(`${VOLTAR}?msg=enviada`);
  }
  redirect(VOLTAR);
}

// "Começar este negócio": monta o plano de ações (1 a 2 minutos) e abre o plano. Trava o negócio na vaga.
export async function comecarNegocio(possibilityId: string) {
  const user = await requireActiveAccess();
  const r = await criarPlanoDoNegocio(user.id, possibilityId);
  if (r.tipo === "criado") {
    await fecharSobrasSeCompleto(user.id);
    redirect(`/planos/${r.planId}?novo=1`);
  }
  if (r.tipo === "ja_existe") redirect(`/planos/${r.planId}`);
  if (r.tipo === "conflito") {
    await reabrirSeNecessario(user.id);
    redirect(`${VOLTAR}?conflito=${encodeURIComponent(r.aviso)}`);
  }
  redirect(`${VOLTAR}?erro=${encodeURIComponent(r.mensagem)}`);
}

// "Por agora não": a pessoa segue com os negócios que tem; o convite para refinar fica guardado.
export async function adiarRefinamento() {
  const user = await requireActiveAccess();
  const diagnostic = await db.diagnostic.findFirst({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { id: true } });
  if (diagnostic) {
    (await cookies()).set(COOKIE_REFINO_ADIADO, diagnostic.id, { maxAge: 60 * 60 * 24 * 365, path: "/", sameSite: "lax", httpOnly: true });
  }
  redirect(VOLTAR);
}
