"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { estadoDaMeta, lerCampos, lerTrilha, pendencias, type Meta, type Registros } from "@/lib/plano/metas";

export type EstadoDoRegistro = { erro?: string[]; salvo?: boolean };

// Salva o que a pessoa escreveu numa ação. Com "concluir", só fecha a ação se os campos obrigatórios
// estiverem preenchidos e nenhuma resposta ainda estiver pendente. Editar depois pode reabrir.
export async function salvarRegistro(
  planId: string,
  acaoId: string,
  _anterior: EstadoDoRegistro,
  formData: FormData,
): Promise<EstadoDoRegistro> {
  const user = await requireActiveAccess();

  const plan = await db.plan.findFirst({
    where: { id: planId, userId: user.id },
    include: { acoes: { select: { id: true, sequencia: true, meta: true, caminho: true, status: true } } },
  });
  const acao = plan ? await db.planAcao.findFirst({ where: { id: acaoId, planId } }) : null;
  if (!plan || !acao || !acao.meta) return { erro: ["Ação não encontrada."] };

  const trilha = lerTrilha(plan.trilha);
  const estado = estadoDaMeta(plan.acoes, trilha, acao.meta as Meta);
  if (estado === "BLOQUEADA" || estado === "ESCOLHER") return { erro: ["Esta meta ainda não está aberta."] };
  if (acao.caminho && acao.caminho !== trilha.caminhos[String(acao.meta)]) {
    return { erro: ["Esta ação não faz parte do caminho escolhido."] };
  }

  const campos = lerCampos(acao.campos);
  const registros: Registros = {};
  for (const c of campos) registros[c.id] = String(formData.get(c.id) ?? "").slice(0, 3000);

  const concluir = formData.get("intencao") === "concluir";
  const faltam = pendencias(campos, registros);
  // Uma ação já concluída continua concluída se o que foi salvo ainda estiver completo.
  const concluida = faltam.length === 0 && (concluir || acao.status === "CONCLUIDA");
  const temAlgo = campos.some((c) => registros[c.id].trim() && registros[c.id] !== (c.inicial ?? ""));
  const status = concluida ? "CONCLUIDA" : temAlgo ? "EM_ANDAMENTO" : "A_FAZER";

  await db.planAcao.update({
    where: { id: acao.id },
    data: { registros, status, concluidaEm: concluida ? (acao.concluidaEm ?? new Date()) : null },
  });

  revalidatePath("/");
  revalidatePath("/planos");
  revalidatePath(`/planos/${planId}`, "layout");

  return concluir && !concluida ? { erro: faltam } : { salvo: true };
}
