import { db } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import type { PossibilityRole } from "@/generated/prisma/client";
import { lerTrilha, medalhasConquistadas } from "./metas";

// Medalhas do cabeçalho: de 0 a 3, uma por meta concluída do plano em execução.
// Usado só pelo AppHeader, pra mostrar o ícone do negócio ativo + medalhas
// conquistadas em todo canto do app — nunca redireciona (o header aparece em
// várias páginas com regras de acesso diferentes), só devolve null quando não há
// sessão ou não há plano ativo.
export async function loadActivePlanBadge(): Promise<{
  papel: PossibilityRole;
  achievedCount: number;
} | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const plan = await db.plan.findFirst({
    where: { userId: user.id, status: "ATIVO" },
    select: {
      possibility: { select: { papel: true } },
      trilha: true,
      acoes: { select: { sequencia: true, status: true, meta: true, caminho: true } },
    },
  });
  if (!plan) return null;

  return { papel: plan.possibility.papel, achievedCount: medalhasConquistadas(plan.acoes, lerTrilha(plan.trilha)) };
}
