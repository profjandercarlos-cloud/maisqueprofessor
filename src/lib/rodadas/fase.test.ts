import { beforeEach, describe, expect, it, vi } from "vitest";

const updateMany = vi.fn();
vi.mock("@/lib/db", () => ({ db: { generationRound: { updateMany: (...a: unknown[]) => updateMany(...a) } } }));

import { CLAIM_TIMEOUT_MS, claimPhase } from "./fase";

describe("claimPhase", () => {
  beforeEach(() => updateMany.mockReset());

  it("só reivindica uma rodada sem lock ou com lock expirado, no status esperado", async () => {
    updateMany.mockResolvedValue({ count: 1 });
    expect(await claimPhase("r1", "PENDENTE")).toBe(true);
    const { where } = updateMany.mock.calls[0][0];
    expect(where.id).toBe("r1");
    expect(where.status).toBe("PENDENTE");
    expect(where.OR[0]).toEqual({ claimedAt: null });
    const limite = (where.OR[1].claimedAt.lt as Date).getTime();
    expect(Date.now() - limite).toBeGreaterThanOrEqual(CLAIM_TIMEOUT_MS - 1000);
  });

  it("quem perde a corrida recebe false", async () => {
    updateMany.mockResolvedValue({ count: 0 });
    expect(await claimPhase("r1", "PENDENTE")).toBe(false);
  });
});
