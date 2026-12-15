"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { DIAS_DE_PRAZO, ESCOLHAS, estadoDaMeta, lerTrilha } from "@/lib/plano/metas";
import { somarDias } from "@/lib/plano/prazos";

// Só 1 plano fica ativo por vez (é o que aparece no Painel). Ativar um pausa o outro.
// Sem semanas, não há mais prazo para recalibrar: o plano retoma de onde parou.
export async function activatePlan(planId: string) {
  const user = await requireActiveAccess();

  const plan = await db.plan.findUnique({ where: { id: planId } });
  if (!plan || plan.userId !== user.id) redirect("/planos");
  if (plan.status === "ATIVO") redirect(`/planos/${planId}`);

  const now = new Date();
  await db.$transaction(async (tx) => {
    await tx.plan.updateMany({
      where: { userId: user.id, status: "ATIVO", id: { not: planId } },
      data: { status: "PAUSADO", pausedAt: now },
    });
    await tx.plan.update({ where: { id: planId }, data: { status: "ATIVO", pausedAt: null } });
  });

  redirect(`/planos/${planId}`);
}

// No começo das metas 2 e 3 a pessoa diz o que aconteceu, e o plano mostra só as ações daquele
// caminho. Pode trocar depois: as ações comuns da meta voltam a ficar abertas para serem revistas.
export async function escolherCaminho(planId: string, meta: 2 | 3, formData: FormData) {
  const user = await requireActiveAccess();

  const plan = await db.plan.findFirst({
    where: { id: planId, userId: user.id },
    include: { acoes: { select: { sequencia: true, meta: true, caminho: true, status: true } } },
  });
  if (!plan) redirect("/planos");

  const caminho = String(formData.get("caminho") ?? "");
  const trilha = lerTrilha(plan.trilha);
  const anterior = trilha.caminhos[String(meta)];
  if (!ESCOLHAS[meta].opcoes.some((o) => o.valor === caminho) || caminho === anterior) redirect(`/planos/${planId}`);
  if (estadoDaMeta(plan.acoes, trilha, meta) === "BLOQUEADA") redirect(`/planos/${planId}`);

  trilha.caminhos[String(meta)] = caminho;
  trilha.prazos[String(meta)] ??= somarDias(new Date(), DIAS_DE_PRAZO[meta]);
  await db.plan.update({ where: { id: planId }, data: { trilha } });
  if (anterior) {
    await db.planAcao.updateMany({
      where: { planId, meta, caminho: null, status: "CONCLUIDA" },
      data: { status: "EM_ANDAMENTO", concluidaEm: null },
    });
  }

  revalidatePath(`/planos/${planId}`, "layout");
  redirect(`/planos/${planId}#meta-${meta}`);
}

export async function definirPrazo(planId: string, meta: 1 | 2 | 3, formData: FormData) {
  const user = await requireActiveAccess();
  const plan = await db.plan.findFirst({ where: { id: planId, userId: user.id }, select: { trilha: true } });
  const prazo = String(formData.get("prazo") ?? "");
  if (!plan || !/^\d{4}-\d{2}-\d{2}$/.test(prazo)) redirect(`/planos/${planId}`);

  const trilha = lerTrilha(plan.trilha);
  trilha.prazos[String(meta)] = prazo;
  await db.plan.update({ where: { id: planId }, data: { trilha } });
  revalidatePath(`/planos/${planId}`);
  redirect(`/planos/${planId}#meta-${meta}`);
}
