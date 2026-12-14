import { describe, expect, it } from "vitest";
import {
  codificarMotivos,
  lerMotivos,
  motivosArquivados,
  podeArquivar,
  podeCriarPlano,
  podeRestaurar,
  refinoDisponivel,
  type NegocioDoFluxo,
} from "./regras";

const n = (status: NegocioDoFluxo["status"], temPlano = false): NegocioDoFluxo => ({ id: "a", status, temPlano });

describe("arquivar e restaurar", () => {
  it("negócio com plano não pode ser arquivado", () => {
    expect(podeArquivar(n("APROVADA", true))).toBe(false);
    expect(podeArquivar(n("PENDENTE"))).toBe(true);
    expect(podeArquivar(n("REJEITADA"))).toBe(false);
  });

  it("volta o que a pessoa arquivou, mas não o que nunca foi visto nem o que não cabe", () => {
    expect(podeRestaurar({ status: "REJEITADA", motivoDispensa: "NAO_ME_VEJO" })).toBe(true);
    expect(podeRestaurar({ status: "REJEITADA", motivoDispensa: "SOBRA_DA_RODADA" })).toBe(false);
    expect(podeRestaurar({ status: "REJEITADA", motivoDispensa: "NAO_CABE_NAS_CONDICOES" })).toBe(false);
    expect(podeRestaurar({ status: "PENDENTE" })).toBe(false);
  });
});

describe("limite de planos", () => {
  it("até 3 planos", () => {
    expect(podeCriarPlano(n("PENDENTE"), 2)).toBe(true);
    expect(podeCriarPlano(n("PENDENTE"), 3)).toBe(false);
    expect(podeCriarPlano(n("REJEITADA"), 0)).toBe(false);
  });
});

describe("refino", () => {
  const r1 = { roundNumber: 1, tipo: "CATALOGO" as const, status: "CONCLUIDO" };

  it("aparece depois da primeira rodada pronta e some depois de refinar", () => {
    expect(refinoDisponivel([])).toBe(false);
    expect(refinoDisponivel([{ ...r1, status: "PENDENTE" }])).toBe(false);
    expect(refinoDisponivel([r1])).toBe(true);
    expect(refinoDisponivel([r1, { roundNumber: 2, tipo: "LIVRE", status: "CONCLUIDO" }])).toBe(false);
    expect(refinoDisponivel([r1, { roundNumber: 2, tipo: "LIVRE", status: "GERANDO" }])).toBe(false);
  });

  it("uma tentativa que falhou não conta", () => {
    expect(refinoDisponivel([r1, { roundNumber: 2, tipo: "LIVRE", status: "FALHOU" }])).toBe(true);
  });
});

describe("motivos", () => {
  it("grava vários motivos e o texto livre, e lê de volta", () => {
    const salvo = codificarMotivos(["POUCO_MERCADO", "RETORNO_BAIXO"], "  poucas escolas,  na cidade ");
    expect(lerMotivos(salvo)).toEqual({ codigos: ["POUCO_MERCADO", "RETORNO_BAIXO"], texto: "poucas escolas, na cidade" });
    expect(lerMotivos(null)).toEqual({ codigos: [], texto: "" });
  });

  it("junta só os motivos da pessoa, sem repetir", () => {
    const negocios = [
      { status: "REJEITADA" as const, motivoDispensa: "TECNICO_DEMAIS,NAO_ME_VEJO|x" },
      { status: "REJEITADA" as const, motivoDispensa: "TECNICO_DEMAIS" },
      { status: "REJEITADA" as const, motivoDispensa: "NAO_CABE_NAS_CONDICOES" },
      { status: "PENDENTE" as const, motivoDispensa: "LONGE_DA_EDUCACAO" },
    ];
    expect(motivosArquivados(negocios)).toEqual(["TECNICO_DEMAIS", "NAO_ME_VEJO"]);
  });
});
