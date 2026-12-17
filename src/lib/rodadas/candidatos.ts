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
  /** Descrição curta da ideia, para a IA ler junto com o nome. */
  resumo?: string;
  ficha: FichaIdeia;
  /** Remuneração mensal do dono no cenário de 5 anos do catálogo (simulação, não promessa). */
  remuneracaoEstimada?: number;
};

export type CondicoesDaPessoa = {
  investimento: "SEM_INVESTIMENTO" | "ATE_300" | "DE_300_A_1000" | "ACIMA_DE_1000" | null;
  soOnline: boolean;
  soPortugues: boolean;
  naoAceitaExposicao: boolean;
  /** Máximo de horas por semana que a pessoa disse ter; null se não respondeu. */
  horasMaximas: number | null;
  /** Quer ideias completamente fora da educação. */
  foraDaEducacao: boolean;
  /** Aceita trabalho remoto e não marcou presencial nem híbrido. */
  soRemoto: boolean;
  /** Formas de ganhar dinheiro que a pessoa prefere evitar, já no vocabulário da ficha (comoGanha). */
  evitaGanhos: string[];
  /** Marcou "não aceito" para renda predominantemente variável: ideias de receita avulsa saem. */
  naoAceitaRendaVariavel: boolean;
};

// "O que evitar" da pergunta de formas de receber, traduzido para o campo "como ganha" da ficha.
// "Cobrar por hora" não tem equivalente: nenhuma ideia do catálogo é definida por hora.
const GANHO_EVITADO: Record<string, string> = {
  por_trabalho_fechado: "projeto",
  mensalidade: "mensalidade",
  venda_de_produtos: "produto",
  comissao_indicacao: "comissao",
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
  const distancia = deepGet(answers, ["blocoA", "distanciaEducacao"]);
  const formatos = deepGet(answers, ["blocoD", "formatosAceitos"]);
  const evitadas = deepGet(answers, ["blocoRota", "formasDeReceitaEvitadas"]);
  const marcados = Array.isArray(formatos) ? (formatos as string[]) : [];
  return {
    foraDaEducacao: distancia === "completamente_fora",
    soRemoto: marcados.includes("remoto") && !marcados.includes("presencial") && !marcados.includes("hibrido"),
    evitaGanhos: (Array.isArray(evitadas) ? (evitadas as string[]) : []).map((v) => GANHO_EVITADO[v]).filter(Boolean),
    horasMaximas: typeof horas === "string" ? (HORAS_MAXIMAS[horas] ?? null) : null,
    investimento: typeof inv === "string" && nivel(inv) >= 0 ? (inv as CondicoesDaPessoa["investimento"]) : null,
    soOnline: typeof cidade === "string" && cidade.endsWith("_online"),
    soPortugues: idiomas === "so_portugues",
    naoAceitaExposicao: pref.exposicaoPublica === "nao_aceito",
    naoAceitaRendaVariavel: pref.rendaVariavel === "nao_aceito",
  };
}

type Regra = (c: CandidatoDoCatalogo) => boolean; // true = a ideia PODE ser oferecida

export type RegraNomeada = { id: string; rotulo: string; regra: Regra };

// A ordem é a prioridade: quando sobram poucas ideias, as últimas são afrouxadas primeiro.
export function regrasReaisNomeadas(cond: CondicoesDaPessoa): RegraNomeada[] {
  const regras: RegraNomeada[] = [];
  if (cond.investimento) {
    const teto = nivel(cond.investimento);
    regras.push({ id: "investimento", rotulo: "o quanto você pode investir", regra: (c) => nivel(c.ficha.investimentoInicial) <= teto });
  }
  if (cond.soOnline) regras.push({ id: "online", rotulo: "atender só online", regra: (c) => c.ficha.formatoEntrega !== "presencial" });
  if (cond.soPortugues) regras.push({ id: "idioma", rotulo: "falar só português", regra: (c) => !c.ficha.exigeOutroIdioma });
  if (cond.naoAceitaRendaVariavel) regras.push({ id: "renda", rotulo: "não aceitar renda variável", regra: (c) => c.ficha.recorrencia !== "avulsa" });
  if (cond.naoAceitaExposicao) regras.push({ id: "expor", rotulo: "não aceitar se expor", regra: (c) => c.ficha.exigeAparecer !== "alta" });
  // As horas por semana não eliminam ideia: o plano começa por um experimento pequeno, que cabe no tempo da pessoa.
  // Elas entram como desconto na pontuação (ver pontuacao.ts) e como informação para o plano.
  if (cond.foraDaEducacao) {
    regras.push({ id: "educacao", rotulo: "querer ideias fora da educação", regra: (c) => c.ficha.distanciaDaEducacao !== "proxima" });
  }
  // "Só remoto" e "só online" eliminam as mesmas ideias: não repete a condição.
  if (cond.soRemoto && !cond.soOnline) regras.push({ id: "remoto", rotulo: "aceitar só trabalho remoto", regra: (c) => c.ficha.formatoEntrega !== "presencial" });
  if (cond.evitaGanhos.length > 0) {
    const evita = new Set(cond.evitaGanhos);
    regras.push({
      id: "ganhos",
      rotulo: "evitar certas formas de ganhar dinheiro",
      regra: (c) => !evita.has(c.ficha.comoGanha[0]),
    });
  }
  return regras;
}

function regrasReais(cond: CondicoesDaPessoa): Regra[] {
  return regrasReaisNomeadas(cond).map((r) => r.regra);
}

// Quantas ideias cada condição elimina sozinha, da que mais elimina para a que menos elimina.
// Serve para a pessoa (e o administrador) entenderem o que mais limitou a escolha.
export function impactoDosFiltros(
  todos: CandidatoDoCatalogo[],
  cond: CondicoesDaPessoa,
): { id: string; rotulo: string; elimina: number }[] {
  return regrasReaisNomeadas(cond)
    .map((r) => ({ id: r.id, rotulo: r.rotulo, elimina: todos.filter((c) => !r.regra(c)).length }))
    .filter((x) => x.elimina > 0)
    .sort((a, b) => b.elimina - a.elimina);
}

// Os motivos sem dado no catálogo (pouco mercado, retorno demorado, não me vejo, outro) ficam para a IA.
function regrasDeMotivo(motivos: MotivoDeDispensa[], condicoes: CondicoesDaPessoa, pisoDeRetorno: number | null): Regra[] {
  const regras: Regra[] = [];
  for (const m of motivos) {
    if (m === "RETORNO_BAIXO" && pisoDeRetorno !== null) regras.push((c) => (c.remuneracaoEstimada ?? 0) > pisoDeRetorno);
    // Quem dispensou uma ideia por exigir tempo passa a ter o limite de horas que declarou (ou 8 h, se não declarou).
    if (m === "EXIGE_TEMPO") {
      const limite = condicoes.horasMaximas ?? 8;
      regras.push((c) => c.ficha.horasSemanaInicio.minimo <= limite);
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
