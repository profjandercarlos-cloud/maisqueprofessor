import { describe, expect, it } from "vitest";
import { CAPACIDADES } from "@/lib/diagnostico/steps";
import { CAPACIDADES_VALORES, lerFicha } from "./ficha";

const valida = {
  versao: 1,
  familia: "marketing_vendas",
  clienteTipico: "empresas",
  formatoEntrega: "remoto",
  capacidades: ["numeros", "tecnologia"],
  areasParaAprender: ["marketing"],
  exigeVender: "alta",
  exigeAparecer: "media",
  barreiraTecnica: "alta",
  investimentoInicial: "ATE_300",
  horasSemanaInicio: { minimo: 8, maximo: 15 },
  exigeOutroIdioma: false,
  distanciaDaEducacao: "media",
  dificuldadeParaIniciante: "exigente",
  especialidadesRelacionadas: ["marketing digital"],
  perfilCompacto: "Gestão de campanhas de anúncios para empresas que querem captar contatos.",
};

describe("lerFicha", () => {
  it("aceita uma ficha completa", () => {
    expect(lerFicha(valida)).not.toBeNull();
  });

  it("rejeita valor fora das opções", () => {
    expect(lerFicha({ ...valida, exigeVender: "muitissima" })).toBeNull();
    expect(lerFicha({ ...valida, investimentoInicial: "DE_1_A_2" })).toBeNull();
  });

  it("rejeita capacidades demais, de menos ou desconhecidas", () => {
    expect(lerFicha({ ...valida, capacidades: ["numeros"] })).toBeNull();
    expect(lerFicha({ ...valida, capacidades: ["numeros", "tecnologia", "explicar", "escrever", "organizar", "resolver"] })).toBeNull();
    expect(lerFicha({ ...valida, capacidades: ["numeros", "voar"] })).toBeNull();
  });

  it("rejeita o que não é ficha", () => {
    expect(lerFicha(null)).toBeNull();
    expect(lerFicha({})).toBeNull();
  });
});

describe("vocabulário da ficha", () => {
  it("as capacidades da ficha são as mesmas do diagnóstico (menos 'outro')", () => {
    const doDiagnostico = CAPACIDADES.map((c) => c.value).filter((v) => v !== "outro");
    expect([...CAPACIDADES_VALORES].sort()).toEqual([...doDiagnostico].sort());
  });
});
