import { describe, expect, it } from "vitest";
import {
  LIMITE_DE_PLANOS,
  NEGOCIOS_POR_RODADA,
  codificarMotivos,
  lerMotivos,
  motivosDasTrocas,
  podeCriarPlano,
  podeTrocar,
  trocaDisponivel,
  type NegocioDoFluxo,
} from "./regras";

const n = (status: NegocioDoFluxo["status"], temPlano = false): NegocioDoFluxo => ({ id: "a", status, temPlano });

describe("quantidades", () => {
  it("5 ideias e até 5 planos", () => {
    expect(NEGOCIOS_POR_RODADA).toBe(5);
    expect(LIMITE_DE_PLANOS).toBe(5);
  });
});

describe("trocar ideias", () => {
  it("ideia com plano ou já trocada não pode ser trocada", () => {
    expect(podeTrocar(n("PENDENTE"))).toBe(true);
    expect(podeTrocar(n("APROVADA", true))).toBe(false);
    expect(podeTrocar(n("PENDENTE", true))).toBe(false);
    expect(podeTrocar(n("REJEITADA"))).toBe(false);
  });
});

describe("a troca vale uma vez", () => {
  const r1 = { roundNumber: 1, tipo: "CATALOGO", status: "CONCLUIDO" };

  it("aparece depois da primeira rodada pronta e some depois de trocar", () => {
    expect(trocaDisponivel([])).toBe(false);
    expect(trocaDisponivel([{ ...r1, status: "PENDENTE" }])).toBe(false);
    expect(trocaDisponivel([r1])).toBe(true);
    expect(trocaDisponivel([r1, { roundNumber: 2, tipo: "CATALOGO", status: "CONCLUIDO" }])).toBe(false);
    expect(trocaDisponivel([r1, { roundNumber: 2, tipo: "CATALOGO", status: "PENDENTE" }])).toBe(false);
  });

  it("uma tentativa que falhou não conta", () => {
    expect(trocaDisponivel([r1, { roundNumber: 2, tipo: "CATALOGO", status: "FALHOU" }])).toBe(true);
  });
});

describe("limite de planos", () => {
  it("até 5 planos, e só de ideia que continua na lista", () => {
    expect(podeCriarPlano(n("PENDENTE"), 4)).toBe(true);
    expect(podeCriarPlano(n("PENDENTE"), 5)).toBe(false);
    expect(podeCriarPlano(n("REJEITADA"), 0)).toBe(false);
    expect(podeCriarPlano(n("APROVADA", true), 0)).toBe(false);
  });
});

describe("motivos", () => {
  it("grava vários motivos e o texto livre, e lê de volta", () => {
    const salvo = codificarMotivos(["POUCO_MERCADO", "RETORNO_BAIXO"], "  poucas escolas,  na cidade ");
    expect(lerMotivos(salvo)).toEqual({ codigos: ["POUCO_MERCADO", "RETORNO_BAIXO"], texto: "poucas escolas, na cidade" });
    expect(lerMotivos(null)).toEqual({ codigos: [], texto: "" });
  });

  it("reúne os motivos das ideias trocadas, sem repetir", () => {
    const motivos = motivosDasTrocas([
      { status: "REJEITADA", motivoDispensa: "POUCO_MERCADO,NAO_ME_VEJO" },
      { status: "REJEITADA", motivoDispensa: "NAO_ME_VEJO|texto" },
      { status: "PENDENTE", motivoDispensa: "RETORNO_BAIXO" },
    ]);
    expect(motivos.sort()).toEqual(["NAO_ME_VEJO", "POUCO_MERCADO"]);
  });
});
