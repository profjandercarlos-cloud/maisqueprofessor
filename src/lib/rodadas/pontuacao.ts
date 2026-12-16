// Pré-seleção por pontos: das ideias que passaram nos filtros, quais merecem a leitura da IA.
// A IA continua escolhendo as 5 finais e escrevendo os textos; aqui só se corta a lista para as melhores.
// Funções puras. Os pesos ficam num objeto para o simulador do administrador poder mexer neles.
import { deepGet } from "@/lib/wizard/deep-set";
import type { CandidatoDoCatalogo } from "./candidatos";

export type Perfil = {
  capacidades: string[];
  areas: string[];
  publicoDesejado: string[];
  entrega: string[];
  prioridade: string | null;
  jaCobrou: string | null;
  evitaVender: boolean;
  evitaSeExpor: boolean;
};

export type Pesos = {
  capacidade: number; // por capacidade em comum
  area: number; // por área em comum
  cliente: number;
  entrega: number;
  prioridade: number; // por condição atendida
  venderEvitado: number; // desconto quando exige vender muito e a pessoa prefere evitar
  exporEvitado: number;
  iniciante: number; // desconto quando a pessoa nunca cobrou e a ideia é exigente
};

export const PESOS_PADRAO: Pesos = {
  capacidade: 3,
  area: 2,
  cliente: 3,
  entrega: 3,
  prioridade: 2,
  venderEvitado: 3,
  exporEvitado: 2,
  iniciante: 2,
};

// As 7 áreas que a pessoa vê, traduzidas para as áreas mais finas da ficha.
const AREAS: Record<string, string[]> = {
  organizar_gerir: ["gestao", "processos", "negocios", "financas"],
  vender_divulgar: ["marketing", "negocios"],
  cuidar_pessoas: ["relacoes_humanas", "inclusao"],
  tecnologia: ["tecnologia"],
  dados: ["dados", "financas", "ciencias_qualidade"],
  conteudo_design: ["escrita", "design"],
  eventos_cultura: ["cultura"],
};

const CLIENTES: Record<string, string[]> = {
  escolas_professores: ["escolas_instituicoes"],
  alunos_familias: ["pessoas_familias"],
  pequenos_negocios: ["empresas"],
  empresas_maiores: ["empresas"],
  autonomos: ["empresas", "misto"],
  social_publico: ["escolas_instituicoes"],
};

// O que a pessoa prefere entregar, nos campos da ficha: como ganha (primeira forma) ou família de trabalho.
const ENTREGAS: Record<string, { ganha?: string[]; familia?: string[] }> = {
  fazer_servico: { ganha: ["projeto", "mensalidade"] },
  ensinar_orientar: { ganha: ["turmas"], familia: ["ensino_formacao"] },
  material_pronto: { ganha: ["produto"] },
  ferramenta_digital: { familia: ["tecnologia_automacao"] },
  conteudo: { ganha: ["produto"], familia: ["conteudo_design"] },
  intermediar: { ganha: ["comissao", "evento"] },
};

const lista = (v: unknown): string[] => (Array.isArray(v) ? (v as string[]) : []);

export function lerPerfil(answers: Record<string, unknown> | null | undefined): Perfil {
  const pref = (deepGet(answers, ["blocoD", "preferenciasEstruturais"]) ?? {}) as Record<string, string>;
  const prioridade = deepGet(answers, ["blocoRefino", "prioridade"]);
  const jaCobrou = deepGet(answers, ["blocoPraticas", "jaCobrou"]);
  return {
    capacidades: lista(deepGet(answers, ["blocoB", "capacidadesSelecionadas"])),
    areas: lista(deepGet(answers, ["blocoC", "areasParaAprender"])),
    publicoDesejado: lista(deepGet(answers, ["blocoRefino", "publico"])),
    entrega: lista(deepGet(answers, ["blocoRefino", "entrega"])),
    prioridade: typeof prioridade === "string" ? prioridade : null,
    jaCobrou: typeof jaCobrou === "string" ? jaCobrou : null,
    evitaVender: pref.vendas === "prefiro_evitar",
    evitaSeExpor: pref.exposicaoPublica === "prefiro_evitar",
  };
}

export type Pontos = { total: number; porCriterio: Record<string, number> };

const ORDEM_INVESTIMENTO = ["SEM_INVESTIMENTO", "ATE_300", "DE_300_A_1000", "ACIMA_DE_1000"];

export function pontuar(c: CandidatoDoCatalogo, p: Perfil, pesos: Pesos = PESOS_PADRAO): Pontos {
  const f = c.ficha;
  const porCriterio: Record<string, number> = {};

  porCriterio.capacidades = f.capacidades.filter((x) => p.capacidades.includes(x)).length * pesos.capacidade;

  const areasDaPessoa = new Set(p.areas.flatMap((a) => AREAS[a] ?? []));
  porCriterio.areas = f.areasParaAprender.filter((x) => areasDaPessoa.has(x)).length * pesos.area;

  const clientes = new Set(p.publicoDesejado.flatMap((x) => CLIENTES[x] ?? []));
  porCriterio.cliente = clientes.has(f.clienteTipico) ? pesos.cliente : f.clienteTipico === "misto" && clientes.size > 0 ? pesos.cliente / 2 : 0;

  const principal = f.comoGanha?.[0];
  porCriterio.entrega = p.entrega.some((e) => {
    const alvo = ENTREGAS[e];
    return !!alvo && ((principal && alvo.ganha?.includes(principal)) || alvo.familia?.includes(f.familia));
  })
    ? pesos.entrega
    : 0;

  let prioridade = 0;
  if (p.prioridade === "comecar_rapido") {
    if (f.dificuldadeParaIniciante !== "exigente") prioridade += 1;
    if (ORDEM_INVESTIMENTO.indexOf(f.investimentoInicial) <= 1) prioridade += 1;
    if (f.horasSemanaInicio.minimo <= 8) prioridade += 1;
  } else if (p.prioridade === "crescer_mais" && (c.remuneracaoEstimada ?? 0) >= 12000) {
    prioridade += 2;
  }
  porCriterio.prioridade = prioridade * pesos.prioridade;

  porCriterio.vender = p.evitaVender && f.exigeVender === "alta" ? -pesos.venderEvitado : 0;
  porCriterio.expor = p.evitaSeExpor ? (f.exigeAparecer === "alta" ? -pesos.exporEvitado : f.exigeAparecer === "media" ? -pesos.exporEvitado / 2 : 0) : 0;
  porCriterio.iniciante = p.jaCobrou === "nunca" && f.dificuldadeParaIniciante === "exigente" ? -pesos.iniciante : 0;

  return { total: Object.values(porCriterio).reduce((a, b) => a + b, 0), porCriterio };
}

export type Pontuado = { candidato: CandidatoDoCatalogo; pontos: Pontos };

// As `quantas` melhores, garantindo pelo menos 3 famílias de trabalho quando houver (a variedade
// importa mais que um décimo de ponto). Empates saem pela ordem do catálogo.
export function preSelecionar(
  candidatos: CandidatoDoCatalogo[],
  perfil: Perfil,
  quantas = 25,
  pesos: Pesos = PESOS_PADRAO,
): Pontuado[] {
  const todos = candidatos.map((c) => ({ candidato: c, pontos: pontuar(c, perfil, pesos) }));
  const ordenados = [...todos].sort((a, b) => b.pontos.total - a.pontos.total);
  const escolhidos = ordenados.slice(0, quantas);

  const familias = new Set(escolhidos.map((x) => x.candidato.ficha.familia));
  if (familias.size < 3) {
    for (const x of ordenados.slice(quantas)) {
      if (familias.has(x.candidato.ficha.familia)) continue;
      escolhidos.push(x);
      familias.add(x.candidato.ficha.familia);
      if (familias.size >= 3) break;
    }
  }
  return escolhidos;
}
