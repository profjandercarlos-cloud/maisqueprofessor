import { describe, expect, it } from "vitest";
import { CAMPOS_DO_FORMATO_2 } from "@/lib/ideias/ficha-exemplo";
import { conteudoDoOriginal, conteudoSchema } from "./conteudo";
import { resumoDaCobertura, resumoPorArea } from "./cobertura";
import { montarNegocioOriginal, simulacaoFecha, type IdeiaDesenvolvida } from "./desenvolver";
import type { FichaIdeia } from "./ficha";
import { ehRepetida, origemIdDaOrdem, semRepetidas, slugDoNome, slugUnico } from "./proposta";

describe("ideias repetidas", () => {
  const existentes = ["Consultoria de processos e produtividade", "Escola de comunicação e oratória"];

  it("recusa o mesmo nome, com outra acentuação ou ordem das palavras", () => {
    expect(ehRepetida("Consultoria de Processos e Produtividade", existentes)).toBe(true);
    expect(ehRepetida("Produtividade e processos: consultoria", existentes)).toBe(true);
    expect(ehRepetida("Escola de comunicacao e oratoria", existentes)).toBe(true);
  });

  it("aceita ideias diferentes, mesmo com o mesmo tipo de empresa", () => {
    expect(ehRepetida("Consultoria de orientação de carreira", existentes)).toBe(false);
    expect(ehRepetida("Programa de mentoria de transição de carreira para professores", ["Programa de mentoria para professores iniciantes"])).toBe(false);
  });

  it("tira as repetidas de uma lista, inclusive entre si, mantendo a ordem", () => {
    const r = semRepetidas([{ nome: "Central de correção de provas" }, { nome: "Central de correção de provas e redações" }, { nome: "Agência de roteiros" }], []);
    expect(r.map((x) => x.nome)).toEqual(["Central de correção de provas", "Agência de roteiros"]);
  });

  it("gera slug, id de origem e evita slug repetido", () => {
    expect(slugDoNome("Central de correção de provas e redações")).toBe("central-de-correcao-de-provas-e-redacoes");
    expect(origemIdDaOrdem(106)).toBe("neg_106");
    const usados = new Set(["a"]);
    expect(slugUnico("a", usados)).toBe("a-2");
    expect(slugUnico("a", usados)).toBe("a-3");
  });
});

const d: IdeiaDesenvolvida = {
  descricao: "Corrige provas e redações por encomenda.",
  exemplo_pratico: "Uma escola envia 80 redações e recebe todas corrigidas com devolutiva em 5 dias.",
  foco_lucratividade: "Padronizar critérios para corrigir mais em menos tempo.",
  paragrafos: ["Escolas têm pouco tempo para corrigir.", "O professor já corrige e conhece critérios."],
  oferta_inicial: "Correção de um lote de 30 redações com devolutiva.",
  plano_inicial: "Combinar critérios com a coordenação e entregar o lote no prazo.",
  observacao_de_escopo: null,
  marcos: ["Fechar os primeiros contratos.", "Formar corretores parceiros.", "Manter a carteira."],
  estrutura_operacao: "O professor coordena e dois corretores atuam por demanda.",
  horas_minimo: 10,
  horas_maximo: 16,
  premissas: "Seis lotes de 40 redações por mês, com dois corretores.",
  receitas: [{ descricao: "Lotes de correção", escopo: "40 redações por lote com devolutiva", quantidade_por_mes: 6, preco_unitario_brl: 900 }],
  custos: [
    { descricao: "Corretores parceiros", valor_mensal_brl: 2000 },
    { descricao: "Ferramentas e administração", valor_mensal_brl: 300 },
    { descricao: "Tributos e encargos", valor_mensal_brl: 600 },
  ],
  remuneracao_proprietario_mensal_brl: 1800,
};

describe("ideia desenvolvida", () => {
  const original = montarNegocioOriginal({ id: "neg_999", slug: "central", categoria: "cat_08", ordem: 999, nome: "Central de correção", resumo: "Corrige provas.", d });

  it("o sistema faz as contas, não a IA", () => {
    const f = original.cenario_cinco_anos.simulacao_financeira;
    expect(f.faturamento_bruto_mensal_brl).toBe(5400);
    expect(f.total_custos_e_remuneracao_mensal_brl).toBe(4700);
    expect(f.resultado_empresa_apos_remuneracao_mensal_brl).toBe(700);
    expect(f.custos_e_remuneracao.at(-1)).toMatchObject({ descricao: "Remuneração bruta do proprietário", valor_mensal_brl: 1800 });
  });

  it("vira um conteúdo válido pelo mesmo caminho das ideias importadas", () => {
    const c = conteudoDoOriginal(original);
    expect(conteudoSchema.safeParse(c).success).toBe(true);
    expect(c.cincoAnos.marcos.map((m) => m.etapa)).toEqual(["Primeiro ano", "Segundo e terceiro anos", "Quarto e quinto anos"]);
    expect(c.cincoAnos.horasSemana).toEqual({ minimo: 10, maximo: 16 });
  });

  it("recusa a simulação que não fecha", () => {
    expect(simulacaoFecha(original)).toBe(true);
    const ruim = montarNegocioOriginal({ id: "n", slug: "s", categoria: "cat_08", ordem: 1, nome: "N", resumo: "R", d: { ...d, remuneracao_proprietario_mensal_brl: 9000 } });
    expect(simulacaoFecha(ruim)).toBe(false);
  });
});

describe("cobertura do banco", () => {
  const ficha = (extra: Partial<FichaIdeia>): FichaIdeia => ({
    versao: 1,
    ...CAMPOS_DO_FORMATO_2,
    familia: "marketing_vendas",
    clienteTipico: "empresas",
    formatoEntrega: "remoto",
    capacidades: ["organizar", "investigar"],
    areasParaAprender: ["marketing"],
    exigeVender: "alta",
    exigeAparecer: "baixa",
    barreiraTecnica: "media",
    investimentoInicial: "ATE_300",
    horasSemanaInicio: { minimo: 8, maximo: 12 },
    exigeOutroIdioma: false,
    distanciaDaEducacao: "media",
    dificuldadeParaIniciante: "exigente",
    especialidadesRelacionadas: [],
    perfilCompacto: "Um negócio de exemplo para os testes do resumo de cobertura.",
    ...extra,
  });

  it("aponta o que o banco tem pouco", () => {
    const texto = resumoDaCobertura([ficha({}), ficha({ clienteTipico: "escolas_instituicoes", horasSemanaInicio: { minimo: 4, maximo: 6 } })]);
    expect(texto).toContain("Ideias aprovadas com ficha: 2");
    expect(texto).toContain("empresas: 1");
    expect(texto).toContain("escolas_instituicoes: 1");
    expect(texto).toContain("6 horas por semana ou menos: 1");
    expect(texto).toContain("improvisar");
  });

  it("sem ideias, avisa", () => {
    expect(resumoDaCobertura([])).toContain("ainda não tem");
  });
});

describe("resumoPorArea", () => {
  it("conta só as aprovadas e lista a área mais vazia primeiro", () => {
    const texto = resumoPorArea(
      [{ categoria: "cat_01", status: "APROVADO" }, { categoria: "cat_11", status: "REJEITADO" }],
      [{ id: "cat_01", nome: "Ensino" }, { id: "cat_11", nome: "Terceiro setor" }],
    );
    expect(texto).toContain("cat_11 Terceiro setor: 0; cat_01 Ensino: 1");
  });
});
