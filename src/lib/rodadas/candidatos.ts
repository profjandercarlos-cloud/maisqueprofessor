// Quais ideias do catálogo podem ser oferecidas a esta pessoa nesta rodada. Funções puras.
//
// Só restrições REAIS eliminam uma ideia (orçamento, atender presencialmente, idioma, o que a pessoa
// disse que NÃO aceita e os motivos que ela deu ao dispensar). Habilidade que a pessoa ainda não
// tem nunca elimina: o plano existe para ela desenvolvê-la. Quando as restrições deixariam poucas
// ideias, elas vão sendo afrouxadas (as de motivo primeiro), para a pessoa nunca ficar sem opção.
import { deepGet } from "@/lib/wizard/deep-set";
import type { FichaIdeia } from "@/lib/ideias/ficha";
import type { MotivoDeDispensa } from "./regras";

export type CandidatoDoCatalogo = {
  /** Identificador estável do arquivo importado ("neg_001"): é o que a IA devolve. */
  origemId: string;
  /** Id da ideia no banco. */
  ideiaId: string;
  nome: string;
  ficha: FichaIdeia;
  /** Remuneração mensal do dono no cenário de 5 anos do catálogo (simulação, não promessa). */
  remuneracaoEstimada?: number;
};

export type CondicoesDaPessoa = {
  investimento: "SEM_INVESTIMENTO" | "ATE_300" | "DE_300_A_1000" | "ACIMA_DE_1000" | null;
  soOnline: boolean;
  soPortugues: boolean;
  naoAceitaVender: boolean;
  naoAceitaExposicao: boolean;
  /** Máximo de horas por semana que a pessoa disse ter; null se não respondeu. */
  horasMaximas: number | null;
};

const HORAS_MAXIMAS: Record<string, number> = { ate_3: 3, de_4_a_6: 6, de_7_a_10: 10, de_11_a_15: 15, mais_de_15: 60 };

const ORDEM_DE_INVESTIMENTO = ["SEM_INVESTIMENTO", "ATE_300", "DE_300_A_1000", "ACIMA_DE_1000"] as const;
const nivel = (v: string) => ORDEM_DE_INVESTIMENTO.indexOf(v as (typeof ORDEM_DE_INVESTIMENTO)[number]);

export function lerCondicoes(answers: Record<string, unknown> | null | undefined): CondicoesDaPessoa {
  const inv = deepGet(answers, ["blocoPraticas", "investimento"]);
  const cidade = deepGet(answers, ["blocoPraticas", "cidadePresencial"]);
  const idiomas = deepGet(answers, ["blocoPraticas", "idiomas"]);
  const pref = (deepGet(answers, ["blocoD", "preferenciasEstruturais"]) ?? {}) as Record<string, string>;
  const horas = deepGet(answers, ["blocoPraticas", "horasPorSemana"]);
  return {
    horasMaximas: typeof horas === "string" ? (HORAS_MAXIMAS[horas] ?? null) : null,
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

// Os motivos sem dado no catálogo (pouco mercado, retorno demorado, não me vejo, outro) ficam para a IA.
function regrasDeMotivo(motivos: MotivoDeDispensa[], condicoes: CondicoesDaPessoa, pisoDeRetorno: number | null): Regra[] {
  const regras: Regra[] = [];
  for (const m of motivos) {
    if (m === "RETORNO_BAIXO" && pisoDeRetorno !== null) regras.push((c) => (c.remuneracaoEstimada ?? 0) > pisoDeRetorno);
    if (m === "EXIGE_TEMPO" && condicoes.horasMaximas !== null) {
      const horas = condicoes.horasMaximas;
      regras.push((c) => c.ficha.horasSemanaInicio.minimo <= horas);
    }
    if (m === "PERTO_DEMAIS_DA_SALA") regras.push((c) => c.ficha.distanciaDaEducacao !== "proxima");
    if (m === "TECNICO_DEMAIS") regras.push((c) => c.ficha.barreiraTecnica !== "alta");
    if (m === "DEPENDE_DE_VENDER_PARA_EMPRESAS") regras.push((c) => c.ficha.exigeVender !== "alta");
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
  /** Maior remuneração estimada entre os dispensados por "retorno baixo": só vale o que passa dela. */
  pisoDeRetorno?: number | null;
}): SelecaoDeCandidatos {
  const { todos, jaOferecidas, condicoes, motivos, minimo, pisoDeRetorno = null } = args;
  const base = todos.filter((c) => !jaOferecidas.has(c.origemId));

  const aplicar = (lista: CandidatoDoCatalogo[], regras: Regra[]) => lista.filter((c) => regras.every((r) => r(c)));

  const reais = regrasReais(condicoes);
  const daMotivacao = regrasDeMotivo(motivos, condicoes, pisoDeRetorno);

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
