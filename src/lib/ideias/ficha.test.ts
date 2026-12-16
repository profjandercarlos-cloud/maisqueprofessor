import { describe, expect, it } from "vitest";
import { CAMPOS_DO_FORMATO_2 } from "@/lib/ideias/ficha-exemplo";
import { CAPACIDADES, getStepBySlug } from "@/lib/diagnostico/steps";
import { CANAIS, CAPACIDADES_VALORES, evidenciaDasFontes, lerFicha } from "./ficha";

const valida = {
  versao: 1,
  ...CAMPOS_DO_FORMATO_2,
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

describe("formato 2", () => {
  const completa = valida;

  it("aceita a ficha completa e recusa a do formato antigo", () => {
    expect(lerFicha(completa)).not.toBeNull();
    expect(lerFicha({ ...valida, formato: undefined, recorrencia: undefined, canaisDoPrimeiroCliente: undefined })).toBeNull();
  });

  it("exige canal do primeiro cliente e aceita lista vazia de disciplinas", () => {
    expect(lerFicha({ ...completa, canaisDoPrimeiroCliente: [] })).toBeNull();
    expect(lerFicha({ ...completa, disciplinasQueAjudam: [] })).not.toBeNull();
    expect(lerFicha({ ...completa, disciplinasQueAjudam: ["exatas", "linguagens", "humanas", "artes_corpo"] })).toBeNull();
  });

  it("a evidência vem do número de fontes", () => {
    expect(evidenciaDasFontes(0)).toBe("hipotese");
    expect(evidenciaDasFontes(1)).toBe("indicios");
    expect(evidenciaDasFontes(3)).toBe("forte");
  });

  it("os canais da ficha são os mesmos valores da pergunta 'primeiros clientes' (menos 'não sei')", () => {
    const st = getStepBySlug("primeiros-clientes");
    const doDiagnostico = st && st.type === "multi-select" ? st.options.map((o) => o.value).filter((v) => v !== "nao_sei") : [];
    expect(CANAIS.map((c) => c.value).sort()).toEqual([...doDiagnostico].sort());
  });
});
