// Reivindicação de uma rodada antes de gastar IA nela. Duas invocações da mesma rodada (a retomada de uma
// rodada travada, por exemplo) nunca geram duas vezes: só avança quem conseguir mudar o status esperado e
// encontrar `claimedAt` vazio ou expirado; quem perde a corrida encontra count !== 1 e encerra sem chamar a OpenAI.
import { db } from "@/lib/db";
import type { GenerationRoundStatus } from "@/generated/prisma/client";

// A rota que executa uma rodada tem maxDuration de 300 s. Um lock mais velho que isso só pode ser de uma
// invocação que já morreu, então é seguro reivindicar de novo. Precisa ficar sempre ACIMA desse teto.
export const CLAIM_TIMEOUT_MS = 320_000;

export async function claimPhase(roundId: string, expectedStatus: GenerationRoundStatus): Promise<boolean> {
  const result = await db.generationRound.updateMany({
    where: {
      id: roundId,
      status: expectedStatus,
      OR: [{ claimedAt: null }, { claimedAt: { lt: new Date(Date.now() - CLAIM_TIMEOUT_MS) } }],
    },
    data: { claimedAt: new Date() },
  });
  return result.count === 1;
}
