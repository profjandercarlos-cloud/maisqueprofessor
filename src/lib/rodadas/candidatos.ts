// Quais ideias do catálogo podem ser oferecidas a esta pessoa nesta rodada. Funções puras.
//
// Só restrições REAIS eliminam uma ideia (orçamento, atender presencialmente, idioma, o que a pessoa
// disse que NÃO aceita e os motivos que ela deu ao dispensar). Habilidade que a pessoa ainda não
// tem nunca elimina: o plano existe para ela desenvolvê-la. Quando as restrições deixariam poucas
// ideias, elas vão sendo afrouxadas (as de motivo primeiro), para a pessoa nunca ficar sem opção.
import { deepGet } from "@/lib/wizard/deep-set";
import type { FichaIdeia } from "@/lib/ideias/ficha";
import type { MotivoDeDispensa } from "./vagas";

export type CandidatoDoCatalogo = {
  /** Identificador estável do arquivo importado ("neg_001"): é o que a IA devolve. */
  origemId: string;
  /** Id da ideia no banco. */
  ideiaId: string;
  nome: string;
  ficha: FichaIdeia;
};

export type CondicoesDaPessoa = {
  investimento: "SEM_INVESTIMENTO" | "ATE_300" | "DE_300_A_1000" | "ACIMA_DE_1000" | null;
  soOnline: boolean;
  soPortugues: boolean;
  naoAceitaVender: boolean;
  naoAceitaExposicao: boolean;
};

const ORDEM_DE_INVESTIMENTO = ["SEM_INVESTIMENTO", "ATE_300", "DE_300_A_1000", "ACIMA_DE_1000"] as const;
const nivel = (v: string) => ORDEM_DE_INVESTIMENTO.indexOf(v as (typeof ORDEM_DE_INVESTIMENTO)[number]);

export function lerCondicoes(answers: Record<string, unknown> | null | undefined): CondicoesDaPessoa {
  const inv = deepGet(answers, ["blocoPraticas", "investimento"]);
  const cidade = deepGet(answers, ["blocoPraticas", "cidadePresencial"]);
  const idiomas = deepGet(answers, ["blocoPraticas", "idiomas"]);
  const pref = (deepGet(answers, ["blocoD", "preferenciasEstruturais"]) ?? {}) as Record<string, string>;
  return {
    investimento: typeof inv === "string" && nivel(inv) >= 0 ? (inv as CondicoesDaPessoa["investimento"]) : null,
    soOnline: typeof cidade === "string" && cidade.endsWith("_online"),
    soPortugues: idiomas === "so_portugues",
    naoAceitaVender: pref.vendas === "nao_aceito",
    naoAceitaExposicao: pref.exposicaoPublica === "nao_aceito",
  };
}

type Regra = (c: CandidatoDoCatalogo) => boolean; // true = a ideia PODE ser oferecida

function regrasReais(cond: CondicoesDaPessoa): Regra[] {
  const regras: Regra[] = [];
  if (cond.investimento) {
    const teto = nivel(cond.investimento);
    regras.push((c) => nivel(c.ficha.investimentoInicial) <= teto);
  }
  if (cond.soOnline) regras.push((c) => c.ficha.formatoEntrega !== "presencial");
  if (cond.soPortugues) regras.push((c) => !c.ficha.exigeOutroIdioma);
  if (cond.naoAceitaVender) regras.push((c) => c.ficha.exigeVender !== "alta");
  if (cond.naoAceitaExposicao) regras.push((c) => c.ficha.exigeAparecer !== "alta");
  return regras;
}

function regrasDeMotivo(motivos: MotivoDeDispensa[]): Regra[] {
  const regras: Regra[] = [];
  for (const m of motivos) {
    if (m === "TECNICO_DEMAIS") regras.push((c) => c.ficha.barreiraTecnica !== "alta");
    if (m === "DEPENDE_DE_VENDER_PARA_EMPRESAS") regras.push((c) => !(c.ficha.clienteTipico === "empresas" && c.ficha.exigeVender !== "baixa"));
    if (m === "EXIGE_INVESTIMENTO") regras.push((c) => nivel(c.ficha.investimentoInicial) <= 1);
    if (m === "LONGE_DA_EDUCACAO") regras.push((c) => c.ficha.distanciaDaEducacao !== "distante");
  }
  return regras;
}

export type SelecaoDeCandidatos = {
  candidatos: CandidatoDoCatalogo[];
  /** true se foi preciso afrouxar alguma restrição real para sobrar opções suficientes. */
  afrouxouRestricoes: boolean;
};

// `minimo`: quantas ideias precisam sobrar para a IA ter o que escolher (bem mais que as vagas).
export function filtrarCandidatos(args: {
  todos: CandidatoDoCatalogo[];
  jaOferecidas: ReadonlySet<string>; // origemId das ideias já mostradas a esta pessoa
  condicoes: CondicoesDaPessoa;
  motivos: MotivoDeDispensa[];
  minimo: number;
}): SelecaoDeCandidatos {
  const { todos, jaOferecidas, condicoes, motivos, minimo } = args;
  const base = todos.filter((c) => !jaOferecidas.has(c.origemId));

  const aplicar = (lista: CandidatoDoCatalogo[], regras: Regra[]) => lista.filter((c) => regras.every((r) => r(c)));

  const reais = regrasReais(condicoes);
  const daMotivacao = regrasDeMotivo(motivos);

  // 1) tudo: restrições reais + motivos
  let pool = aplicar(base, [...reais, ...daMotivacao]);
  if (pool.length >= minimo) return { candidatos: pool, afrouxouRestricoes: false };

  // 2) afrouxa os motivos (são preferência da pessoa, não condição)
  pool = aplicar(base, reais);
  if (pool.length >= minimo) return { candidatos: pool, afrouxouRestricoes: false };

  // 3) afrouxa as restrições reais uma a uma, da última para a primeira, até sobrar o mínimo
  for (let n = reais.length - 1; n >= 0; n--) {
    pool = aplicar(base, reais.slice(0, n));
    if (pool.length >= minimo) return { candidatos: pool, afrouxouRestricoes: true };
  }
  return { candidatos: base, afrouxouRestricoes: reais.length > 0 };
}
