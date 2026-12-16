import { describe, expect, it } from "vitest";
import type { FichaIdeia } from "@/lib/ideias/ficha";
import type { CandidatoDoCatalogo } from "./candidatos";
import { PESOS_PADRAO, lerPerfil, pontuar, preSelecionar } from "./pontuacao";

const ficha = (extra: Partial<FichaIdeia> = {}): FichaIdeia => ({
  versao: 1,
  familia: "marketing_vendas",
  clienteTipico: "empresas",
  formatoEntrega: "remoto",
  capacidades: ["organizar", "investigar"],
  areasParaAprender: ["marketing"],
  exigeVender: "media",
  exigeAparecer: "baixa",
  barreiraTecnica: "media",
  investimentoInicial: "ATE_300",
  horasSemanaInicio: { minimo: 5, maximo: 10 },
  exigeOutroIdioma: false,
  distanciaDaEducacao: "media",
  dificuldadeParaIniciante: "moderada",
  especialidadesRelacionadas: [],
  perfilCompacto: "Um negócio de exemplo para os testes da pontuação das ideias.",
  comoGanha: ["projeto"],
  ...extra,
});
const c = (id: string, extra: Partial<FichaIdeia> = {}, remuneracao = 5000): CandidatoDoCatalogo => ({
  origemId: id,
  ideiaId: `i-${id}`,
  nome: id,
  ficha: ficha(extra),
  remuneracaoEstimada: remuneracao,
});

describe("lerPerfil", () => {
  it("lê capacidades, áreas, cliente, entrega, prioridade e o que a pessoa prefere evitar", () => {
    const p = lerPerfil({
      blocoB: { capacidadesSelecionadas: ["organizar"] },
      blocoC: { areasParaAprender: ["dados"] },
      blocoRefino: { publico: ["escolas_professores"], entrega: ["ensinar_orientar"], prioridade: "comecar_rapido" },
      blocoPraticas: { jaCobrou: "nunca" },
      blocoD: { preferenciasEstruturais: { vendas: "prefiro_evitar", exposicaoPublica: "prefiro_evitar" } },
    });
    expect(p).toMatchObject({
      capacidades: ["organizar"],
      areas: ["dados"],
      publicoDesejado: ["escolas_professores"],
      entrega: ["ensinar_orientar"],
      prioridade: "comecar_rapido",
      jaCobrou: "nunca",
      evitaVender: true,
      evitaSeExpor: true,
    });
  });

  it("sem respostas, o perfil é vazio", () => {
    expect(lerPerfil(null)).toMatchObject({ capacidades: [], areas: [], prioridade: null, evitaVender: false });
  });
});

describe("pontuar", () => {
  const perfil = lerPerfil({
    blocoB: { capacidadesSelecionadas: ["organizar", "investigar", "numeros"] },
    blocoC: { areasParaAprender: ["vender_divulgar"] },
    blocoRefino: { publico: ["escolas_professores"], entrega: ["ensinar_orientar"] },
  });

  it("soma por capacidade e área em comum, cliente e entrega", () => {
    const igual = pontuar(c("a"), perfil);
    expect(igual.porCriterio.capacidades).toBe(2 * PESOS_PADRAO.capacidade);
    expect(igual.porCriterio.areas).toBe(PESOS_PADRAO.area);
    expect(igual.porCriterio.cliente).toBe(0);

    const escola = pontuar(c("b", { clienteTipico: "escolas_instituicoes", comoGanha: ["turmas"], familia: "ensino_formacao" }), perfil);
    expect(escola.porCriterio.cliente).toBe(PESOS_PADRAO.cliente);
    expect(escola.porCriterio.entrega).toBe(PESOS_PADRAO.entrega);
    expect(escola.total).toBeGreaterThan(igual.total);
  });

  it("desconta quando exige vender e a pessoa prefere evitar, e quando nunca cobrou e a ideia é exigente", () => {
    const p = lerPerfil({ blocoD: { preferenciasEstruturais: { vendas: "prefiro_evitar" } }, blocoPraticas: { jaCobrou: "nunca" } });
    const dura = pontuar(c("d", { exigeVender: "alta", dificuldadeParaIniciante: "exigente" }), p);
    expect(dura.porCriterio.vender).toBe(-PESOS_PADRAO.venderEvitado);
    expect(dura.porCriterio.iniciante).toBe(-PESOS_PADRAO.iniciante);
    expect(pontuar(c("e", { exigeVender: "baixa" }), p).total).toBe(0);
  });

  it('"começar rápido" favorece ideias acessíveis, baratas e de poucas horas', () => {
    const p = lerPerfil({ blocoRefino: { prioridade: "comecar_rapido" } });
    const rapida = pontuar(c("r", { dificuldadeParaIniciante: "moderada", investimentoInicial: "SEM_INVESTIMENTO", horasSemanaInicio: { minimo: 4, maximo: 8 } }), p);
    const lenta = pontuar(c("l", { dificuldadeParaIniciante: "exigente", investimentoInicial: "DE_300_A_1000", horasSemanaInicio: { minimo: 12, maximo: 20 } }), p);
    expect(rapida.total).toBeGreaterThan(lenta.total);
  });

  it("os pesos podem ser mudados", () => {
    const p = lerPerfil({ blocoB: { capacidadesSelecionadas: ["organizar"] } });
    expect(pontuar(c("a"), p, { ...PESOS_PADRAO, capacidade: 10 }).porCriterio.capacidades).toBe(10);
  });
});

describe("preSelecionar", () => {
  it("fica com as de mais pontos e mantém a ordem do catálogo nos empates", () => {
    const perfil = lerPerfil({ blocoB: { capacidadesSelecionadas: ["numeros"] } });
    const todos = [c("a"), c("b", { capacidades: ["numeros", "organizar"] }), c("c")];
    expect(preSelecionar(todos, perfil, 2).map((x) => x.candidato.origemId)).toEqual(["b", "a"]);
  });

  it("garante pelo menos 3 famílias de trabalho quando houver", () => {
    const perfil = lerPerfil({ blocoB: { capacidadesSelecionadas: ["numeros"] } });
    const todos = [
      c("m1", { capacidades: ["numeros"] }),
      c("m2", { capacidades: ["numeros"] }),
      c("m3", { capacidades: ["numeros"] }),
      c("t1", { familia: "tecnologia_automacao" }),
      c("e1", { familia: "eventos_comunidades" }),
    ];
    const familias = new Set(preSelecionar(todos, perfil, 3).map((x) => x.candidato.ficha.familia));
    expect(familias.size).toBeGreaterThanOrEqual(3);
  });
});
