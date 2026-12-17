import { describe, expect, it } from "vitest";
import { CAMPOS_DO_FORMATO_2 } from "@/lib/ideias/ficha-exemplo";
import type { FichaIdeia } from "@/lib/ideias/ficha";
import type { CandidatoDoCatalogo } from "./candidatos";
import { PESOS_PADRAO, lerPerfil, pontuar, preSelecionar } from "./pontuacao";

const ficha = (extra: Partial<FichaIdeia> = {}): FichaIdeia => ({
  versao: 1,
  ...CAMPOS_DO_FORMATO_2,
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
      blocoD: { preferenciasEstruturais: { exposicaoPublica: "prefiro_evitar" } },
    });
    expect(p).toMatchObject({
      capacidades: ["organizar"],
      areas: ["dados"],
      publicoDesejado: ["escolas_professores"],
      entrega: ["ensinar_orientar"],
      prioridade: "comecar_rapido",
      jaCobrou: "nunca",
      evitaSeExpor: true,
    });
  });

  it("sem respostas, o perfil é vazio", () => {
    expect(lerPerfil(null)).toMatchObject({ capacidades: [], areas: [], prioridade: null });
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

  it("desconta quando a pessoa nunca cobrou e a ideia é exigente; vender não desconta nada", () => {
    const p = lerPerfil({ blocoD: { preferenciasEstruturais: { vendas: "prefiro_evitar" } }, blocoPraticas: { jaCobrou: "nunca" } });
    // Resposta antiga sobre vendas é ignorada.
    const dura = pontuar(c("d", { exigeVender: "alta", dificuldadeParaIniciante: "exigente" }), p);
    expect(dura.porCriterio.vender).toBeUndefined();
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

describe("horas por semana", () => {
  it("o piloto que pede mais horas do que a pessoa tem só desconta pontos, nunca elimina", () => {
    const p = lerPerfil({ blocoPraticas: { horasPorSemana: "ate_3" } });
    const pesada = pontuar(c("a", { horasSemanaInicio: { minimo: 8, maximo: 12 } }), p);
    const leve = pontuar(c("b", { horasSemanaInicio: { minimo: 2, maximo: 3 } }), p);
    expect(pesada.porCriterio.horas).toBe(-PESOS_PADRAO.horas);
    expect(leve.porCriterio.horas).toBe(0);
  });
});

describe("campos do formato 2 da ficha", () => {
  it("a disciplina da pessoa dá ponto quando ajuda na ideia", () => {
    const p = lerPerfil({ blocoPraticas: { disciplinaEtapa: "Matemática no ensino médio" } });
    expect(p.disciplinas).toEqual(["exatas"]);
    expect(pontuar(c("a", { disciplinasQueAjudam: ["exatas"] }), p).porCriterio.disciplina).toBe(PESOS_PADRAO.disciplina);
    expect(pontuar(c("b", { disciplinasQueAjudam: ["linguagens"] }), p).porCriterio.disciplina).toBe(0);
    expect(pontuar(c("c", { disciplinasQueAjudam: [] }), p).porCriterio.disciplina).toBe(0);
  });

  it("o jeito de chegar ao primeiro cliente dá ponto quando combina", () => {
    const p = lerPerfil({ blocoPraticas: { primeirosClientes: ["redes", "parcerias"] } });
    expect(pontuar(c("a", { canaisDoPrimeiroCliente: ["redes"] }), p).porCriterio.canal).toBe(PESOS_PADRAO.canal);
    expect(pontuar(c("b", { canaisDoPrimeiroCliente: ["empresas"] }), p).porCriterio.canal).toBe(0);
    const naoSei = lerPerfil({ blocoPraticas: { primeirosClientes: ["nao_sei"] } });
    expect(pontuar(c("c", { canaisDoPrimeiroCliente: ["redes"] }), naoSei).porCriterio.canal).toBe(0);
  });

  it("quem prefere evitar renda variável perde ponto nas ideias de receita avulsa", () => {
    const p = lerPerfil({ blocoD: { preferenciasEstruturais: { rendaVariavel: "prefiro_evitar" } } });
    expect(pontuar(c("a", { recorrencia: "avulsa" }), p).porCriterio.rendaVariavel).toBe(-PESOS_PADRAO.rendaVariavelEvitada);
    expect(pontuar(c("b", { recorrencia: "recorrente" }), p).porCriterio.rendaVariavel).toBe(0);
  });

  it("cidade pequena com atendimento presencial perde ponto quando a ideia depende de mercado local", () => {
    const p = lerPerfil({ blocoPraticas: { cidadePresencial: "pequena_presencial" } });
    expect(pontuar(c("a", { formatoEntrega: "presencial", dependenciaDeLugar: "cidade_grande" }), p).porCriterio.lugar).toBe(-PESOS_PADRAO.lugar);
    expect(pontuar(c("b", { formatoEntrega: "remoto", dependenciaDeLugar: "cidade_grande" }), p).porCriterio.lugar).toBe(0);
  });

  it("o ritmo normal acima das horas da pessoa desconta um pouco", () => {
    const p = lerPerfil({ blocoPraticas: { horasPorSemana: "de_4_a_6" } });
    expect(pontuar(c("a", { horasRitmoNormal: { minimo: 12, maximo: 20 } }), p).porCriterio.ritmo).toBe(-PESOS_PADRAO.ritmo);
    expect(pontuar(c("b", { horasRitmoNormal: { minimo: 5, maximo: 8 } }), p).porCriterio.ritmo).toBe(0);
  });

  it("começar rápido favorece quem chega à primeira receita em até 4 semanas", () => {
    const p = lerPerfil({ blocoRefino: { prioridade: "comecar_rapido" } });
    const rapida = pontuar(c("r", { semanasAtePrimeiraReceita: "ate_4" }), p);
    const lenta = pontuar(c("l", { semanasAtePrimeiraReceita: "de_9_a_16" }), p);
    expect(rapida.total).toBeGreaterThan(lenta.total);
  });

  it("capacidade que quase todas as ideias têm vale menos que a rara", () => {
    const p = lerPerfil({ blocoB: { capacidadesSelecionadas: ["organizar", "liderar"] } });
    const todos = [
      c("a", { capacidades: ["organizar", "investigar"] }),
      c("b", { capacidades: ["organizar", "explicar"] }),
      c("c", { capacidades: ["organizar", "liderar"] }),
      c("d", { capacidades: ["organizar", "negociar"] }),
    ];
    const ranking = preSelecionar(todos, p, 4);
    expect(ranking[0].candidato.origemId).toBe("c");
    const so = (id: string) => ranking.find((x) => x.candidato.origemId === id)!.pontos.porCriterio.capacidades;
    expect(so("c")).toBeGreaterThan(so("a"));
  });
});
