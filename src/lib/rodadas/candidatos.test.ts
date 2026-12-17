import { describe, expect, it } from "vitest";
import { CAMPOS_DO_FORMATO_2 } from "@/lib/ideias/ficha-exemplo";
import type { FichaIdeia } from "@/lib/ideias/ficha";
import { filtrarCandidatos, impactoDosFiltros, lerCondicoes, type CandidatoDoCatalogo } from "./candidatos";

const ficha = (extra: Partial<FichaIdeia> = {}): FichaIdeia => ({
  versao: 1,
  ...CAMPOS_DO_FORMATO_2,
  familia: "marketing_vendas",
  clienteTipico: "empresas",
  formatoEntrega: "remoto",
  capacidades: ["numeros", "tecnologia"],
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
  perfilCompacto: "Um negócio de exemplo para os testes do filtro de candidatos.",
  ...extra,
});

const c = (origemId: string, extra: Partial<FichaIdeia> = {}): CandidatoDoCatalogo => ({
  origemId,
  ideiaId: `id-${origemId}`,
  nome: origemId,
  ficha: ficha(extra),
});

const semRestricao = lerCondicoes({});
const base = { jaOferecidas: new Set<string>(), condicoes: semRestricao, motivos: [] as never[], minimo: 1 };

describe("lerCondicoes", () => {
  it("lê orçamento, atendimento, idioma e o que a pessoa não aceita", () => {
    const cond = lerCondicoes({
      blocoPraticas: { investimento: "ATE_300", cidadePresencial: "pequena_online", idiomas: "so_portugues" },
      blocoD: { preferenciasEstruturais: { exposicaoPublica: "prefiro_evitar" } },
    });
    expect(cond).toEqual({
      investimento: "ATE_300",
      soOnline: true,
      soPortugues: true,
      naoAceitaExposicao: false,
      horasMaximas: null,
      foraDaEducacao: false,
      soRemoto: false,
      evitaGanhos: [],
      naoAceitaRendaVariavel: false,
    });
  });

  it("sem respostas não restringe nada", () => {
    expect(lerCondicoes(null)).toEqual({
      investimento: null,
      soOnline: false,
      soPortugues: false,
      naoAceitaExposicao: false,
      horasMaximas: null,
      foraDaEducacao: false,
      soRemoto: false,
      evitaGanhos: [],
      naoAceitaRendaVariavel: false,
    });
  });
});

describe("filtrarCandidatos", () => {
  it("nunca oferece de novo uma ideia já mostrada", () => {
    const r = filtrarCandidatos({ ...base, todos: [c("a"), c("b")], jaOferecidas: new Set(["a"]) });
    expect(r.candidatos.map((x) => x.origemId)).toEqual(["b"]);
  });

  it("respeita o orçamento: não oferece o que exige mais investimento", () => {
    const todos = [c("barata", { investimentoInicial: "SEM_INVESTIMENTO" }), c("cara", { investimentoInicial: "ACIMA_DE_1000" })];
    const r = filtrarCandidatos({ ...base, todos, condicoes: lerCondicoes({ blocoPraticas: { investimento: "ATE_300" } }) });
    expect(r.candidatos.map((x) => x.origemId)).toEqual(["barata"]);
  });

  it("quem só atende online não recebe negócio presencial; quem só fala português não recebe o que exige outro idioma", () => {
    const todos = [c("remoto"), c("presencial", { formatoEntrega: "presencial" }), c("idioma", { exigeOutroIdioma: true })];
    const cond = lerCondicoes({ blocoPraticas: { cidadePresencial: "grande_online", idiomas: "so_portugues" } });
    expect(filtrarCandidatos({ ...base, todos, condicoes: cond }).candidatos.map((x) => x.origemId)).toEqual(["remoto"]);
  });

  it("respeita o 'não aceito' em se expor, e vender não elimina nada", () => {
    const todos = [c("calmo", { exigeVender: "baixa", exigeAparecer: "baixa" }), c("vende", { exigeVender: "alta" }), c("aparece", { exigeAparecer: "alta" })];
    const cond = lerCondicoes({ blocoD: { preferenciasEstruturais: { vendas: "nao_aceito", exposicaoPublica: "nao_aceito" } } });
    // "vendas" de respostas antigas é ignorado; só a exposição elimina.
    expect(filtrarCandidatos({ ...base, todos, condicoes: cond }).candidatos.map((x) => x.origemId)).toEqual(["calmo", "vende"]);
  });

  it("habilidade que a pessoa não tem nunca elimina (só restrições reais)", () => {
    const todos = [c("tecnico", { barreiraTecnica: "alta", dificuldadeParaIniciante: "exigente" })];
    expect(filtrarCandidatos({ ...base, todos }).candidatos).toHaveLength(1);
  });

  it("o motivo 'técnico demais' tira as de barreira alta quando sobram ideias suficientes", () => {
    const todos = [c("a"), c("b"), c("tec", { barreiraTecnica: "alta" })];
    const r = filtrarCandidatos({ ...base, todos, motivos: ["TECNICO_DEMAIS"], minimo: 2 });
    expect(r.candidatos.map((x) => x.origemId)).toEqual(["a", "b"]);
    expect(r.afrouxouRestricoes).toBe(false);
  });

  it("afrouxa o motivo (não a condição real) quando ele deixaria poucas ideias", () => {
    const todos = [c("a", { barreiraTecnica: "alta" }), c("b", { barreiraTecnica: "alta" })];
    const r = filtrarCandidatos({ ...base, todos, motivos: ["TECNICO_DEMAIS"], minimo: 2 });
    expect(r.candidatos).toHaveLength(2);
    expect(r.afrouxouRestricoes).toBe(false);
  });

  it("'retorno baixo' só deixa passar quem tem estimativa maior que a dispensada", () => {
    const todos = [{ ...c("menor"), remuneracaoEstimada: 8000 }, { ...c("maior"), remuneracaoEstimada: 12000 }];
    const r = filtrarCandidatos({ ...base, todos, motivos: ["RETORNO_BAIXO"], pisoDeRetorno: 9000 });
    expect(r.candidatos.map((x) => x.origemId)).toEqual(["maior"]);
  });

  it("'exige tempo' respeita as horas que a pessoa tem; 'perto demais da sala' tira as próximas da educação", () => {
    const todos = [
      c("leve", { horasSemanaInicio: { minimo: 4, maximo: 8 } }),
      c("pesada", { horasSemanaInicio: { minimo: 12, maximo: 20 } }),
      c("escolar", { distanciaDaEducacao: "proxima" }),
    ];
    const condicoes = lerCondicoes({ blocoPraticas: { horasPorSemana: "de_4_a_6" } });
    const r = filtrarCandidatos({ ...base, todos, condicoes, motivos: ["EXIGE_TEMPO", "PERTO_DEMAIS_DA_SALA"] });
    expect(r.candidatos.map((x) => x.origemId)).toEqual(["leve"]);
  });

  it("só afrouxa as condições reais em último caso, e avisa que afrouxou", () => {
    const todos = [c("cara1", { investimentoInicial: "ACIMA_DE_1000" }), c("cara2", { investimentoInicial: "ACIMA_DE_1000" })];
    const r = filtrarCandidatos({ ...base, todos, condicoes: lerCondicoes({ blocoPraticas: { investimento: "SEM_INVESTIMENTO" } }), minimo: 2 });
    expect(r.candidatos).toHaveLength(2);
    expect(r.afrouxouRestricoes).toBe(true);
  });
});

describe("filtros novos: horas, distância da educação, formatos e formas de ganhar", () => {
  it("as horas por semana não eliminam ideias; só o motivo 'exige tempo' passa a usá-las", () => {
    const todos = [c("leve", { horasSemanaInicio: { minimo: 4, maximo: 8 } }), c("pesada", { horasSemanaInicio: { minimo: 12, maximo: 20 } })];
    const condicoes = lerCondicoes({ blocoPraticas: { horasPorSemana: "de_4_a_6" } });
    expect(filtrarCandidatos({ ...base, todos, condicoes }).candidatos.map((x) => x.origemId)).toEqual(["leve", "pesada"]);
    expect(filtrarCandidatos({ ...base, todos, condicoes, motivos: ["EXIGE_TEMPO"] }).candidatos.map((x) => x.origemId)).toEqual(["leve"]);
  });

  it('"completamente fora da educação" tira as ideias próximas da educação', () => {
    const todos = [c("perto", { distanciaDaEducacao: "proxima" }), c("longe", { distanciaDaEducacao: "distante" })];
    const condicoes = lerCondicoes({ blocoA: { distanciaEducacao: "completamente_fora" } });
    expect(filtrarCandidatos({ ...base, todos, condicoes }).candidatos.map((x) => x.origemId)).toEqual(["longe"]);
  });

  it("quem aceita só remoto não recebe ideia presencial; quem marcou presencial ou híbrido recebe", () => {
    const todos = [c("online"), c("local", { formatoEntrega: "presencial" })];
    const soRemoto = lerCondicoes({ blocoD: { formatosAceitos: ["remoto", "autonomo"] } });
    expect(filtrarCandidatos({ ...base, todos, condicoes: soRemoto }).candidatos.map((x) => x.origemId)).toEqual(["online"]);
    const tambemPresencial = lerCondicoes({ blocoD: { formatosAceitos: ["remoto", "presencial"] } });
    expect(filtrarCandidatos({ ...base, todos, condicoes: tambemPresencial }).candidatos).toHaveLength(2);
  });

  it("evita a forma de ganhar que a pessoa disse que prefere evitar", () => {
    const todos = [c("projeto", { comoGanha: ["projeto"] }), c("mensal", { comoGanha: ["mensalidade"] })];
    const condicoes = lerCondicoes({ blocoRota: { formasDeReceitaEvitadas: ["mensalidade"] } });
    expect(filtrarCandidatos({ ...base, todos, condicoes }).candidatos.map((x) => x.origemId)).toEqual(["projeto"]);
  });

  it("mostra quantas ideias cada condição eliminou, da maior para a menor", () => {
    const todos = [
      c("a", { exigeAparecer: "alta", investimentoInicial: "ATE_300" }),
      c("b", { exigeAparecer: "alta", investimentoInicial: "SEM_INVESTIMENTO" }),
      c("c", { exigeAparecer: "alta", investimentoInicial: "DE_300_A_1000" }),
    ];
    const condicoes = lerCondicoes({
      blocoPraticas: { investimento: "SEM_INVESTIMENTO" },
      blocoD: { preferenciasEstruturais: { exposicaoPublica: "nao_aceito" } },
    });
    const impacto = impactoDosFiltros(todos, condicoes);
    expect(impacto.map((i) => [i.id, i.elimina])).toEqual([
      ["expor", 3],
      ["investimento", 2],
    ]);
  });
});

describe("renda variável", () => {
  it("quem não aceita renda variável não recebe ideias de receita avulsa", () => {
    const cond = lerCondicoes({ blocoD: { preferenciasEstruturais: { rendaVariavel: "nao_aceito" } } });
    expect(cond.naoAceitaRendaVariavel).toBe(true);
    const r = filtrarCandidatos({
      todos: [c("a", { recorrencia: "avulsa" }), c("b", { recorrencia: "mista" }), c("c", { recorrencia: "recorrente" })],
      jaOferecidas: new Set(),
      condicoes: cond,
      motivos: [],
      minimo: 1,
    });
    expect(r.candidatos.map((x) => x.origemId)).toEqual(["b", "c"]);
  });
});
