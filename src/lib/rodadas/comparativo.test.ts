import { describe, expect, it } from "vitest";
import { comparativoDoNegocio } from "./comparativo";

describe("comparativoDoNegocio", () => {
  it("usa a classificação guardada quando não há ficha", () => {
    const comparativo = { horasMin: 8, horasMax: 4, investimento: "SEM_INVESTIMENTO", vender: "alta", tecnica: "baixa", formato: "hibrido" };
    expect(comparativoDoNegocio({ comparativo })).toEqual({
      horas: "4 a 8 h",
      investimento: "Nada",
      vender: 3,
      tecnica: 1,
      onde: "Presencial ou online",
      ganha: null,
    });
  });

  it("a ideia livre ganha a forma de receber da sua classe comercial", () => {
    const comparativo = { horasMin: 4, horasMax: 8, investimento: "ATE_300", vender: "media", tecnica: "media", formato: "remoto" };
    expect(comparativoDoNegocio({ comparativo, mecanismoComercialClasse: "intermediacao" })?.ganha).toBe("Comissão");
    expect(comparativoDoNegocio({ comparativo, mecanismoComercialClasse: "software_recorrente" })?.ganha).toBe("Mensalidade");
  });

  it("sem dados, não inventa", () => {
    expect(comparativoDoNegocio({})).toBeNull();
    expect(comparativoDoNegocio({ comparativo: { horasMin: 1 } })).toBeNull();
  });
});
