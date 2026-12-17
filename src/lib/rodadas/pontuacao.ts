// Pré-seleção por pontos: das ideias que passaram nos filtros, quais merecem a leitura da IA.
// A IA continua escolhendo as 5 finais e escrevendo os textos; aqui só se corta a lista para as melhores.
// Funções puras. Os pesos ficam num objeto para o simulador do administrador poder mexer neles.
import { gruposDeDisciplina } from "@/lib/diagnostico/disciplinas";
import { deepGet } from "@/lib/wizard/deep-set";
import { lerCondicoes, type CandidatoDoCatalogo } from "./candidatos";

export type Perfil = {
  capacidades: string[];
  areas: string[];
  publicoDesejado: string[];
  entrega: string[];
  prioridade: string | null;
  jaCobrou: string | null;
  evitaSeExpor: boolean;
  /** Grupos de disciplina que a resposta livre "disciplina e etapa" indica. */
  disciplinas: string[];
  /** Como a pessoa imagina conseguir os primeiros clientes (valores da pergunta "primeiros clientes"). */
  canais: string[];
  evitaRendaVariavel: boolean;
  /** Mora em cidade média ou pequena e aceita atender pessoalmente. */
  cidadePequenaPresencial: boolean;
  horasMaximas: number | null;
};

export type Pesos = {
  capacidade: number; // por capacidade em comum (capacidades que quase toda ideia tem valem menos)
  area: number; // por área em comum
  cliente: number;
  entrega: number;
  prioridade: number; // por condição atendida
  disciplina: number; // a disciplina da pessoa dá vantagem nesta ideia
  canal: number; // o jeito de chegar ao primeiro cliente é o que a pessoa imagina
  exporEvitado: number;
  rendaVariavelEvitada: number; // desconto quando a receita é avulsa e a pessoa prefere evitar renda variável
  iniciante: number; // desconto quando a pessoa nunca cobrou e a ideia é exigente
  lugar: number; // desconto quando a ideia depende de mercado local e a pessoa mora em cidade pequena
  ritmo: number; // desconto quando o ritmo normal da ideia passa das horas que a pessoa tem
  horas: number; // desconto quando o piloto da ideia pede mais horas por semana do que a pessoa tem
};

export const PESOS_PADRAO: Pesos = {
  capacidade: 3,
  area: 2,
  cliente: 3,
  entrega: 3,
  prioridade: 2,
  disciplina: 2,
  canal: 2,
  exporEvitado: 2,
  rendaVariavelEvitada: 2,
  iniciante: 2,
  lugar: 2,
  ritmo: 1,
  horas: 2,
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
    evitaSeExpor: pref.exposicaoPublica === "prefiro_evitar",
    disciplinas: gruposDeDisciplina(deepGet(answers, ["blocoPraticas", "disciplinaEtapa"])),
    canais: lista(deepGet(answers, ["blocoPraticas", "primeirosClientes"])),
    evitaRendaVariavel: pref.rendaVariavel === "prefiro_evitar",
    cidadePequenaPresencial: deepGet(answers, ["blocoPraticas", "cidadePresencial"]) === "pequena_presencial",
    horasMaximas: lerCondicoes(answers).horasMaximas,
  };
}

export type Pontos = { total: number; porCriterio: Record<string, number> };

const ORDEM_INVESTIMENTO = ["SEM_INVESTIMENTO", "ATE_300", "DE_300_A_1000", "ACIMA_DE_1000"];

// Quantas ideias do catálogo têm cada capacidade (de 0 a 1). Quem aparece em quase todas as ideias
// ("organizar", por exemplo) diferencia pouco, então vale menos ponto.
export function frequenciaDasCapacidades(candidatos: CandidatoDoCatalogo[]): Record<string, number> {
  const contagem: Record<string, number> = {};
  for (const c of candidatos) for (const cap of c.ficha.capacidades) contagem[cap] = (contagem[cap] ?? 0) + 1;
  const total = Math.max(candidatos.length, 1);
  return Object.fromEntries(Object.entries(contagem).map(([k, n]) => [k, n / total]));
}

export function pontuar(
  c: CandidatoDoCatalogo,
  p: Perfil,
  pesos: Pesos = PESOS_PADRAO,
  frequencias: Record<string, number> = {},
): Pontos {
  const f = c.ficha;
  const porCriterio: Record<string, number> = {};

  // Sem frequência conhecida, cada capacidade vale o peso cheio; com ela, de 0,5 (comum a todas) a 1,5 (rara).
  porCriterio.capacidades = f.capacidades
    .filter((x) => p.capacidades.includes(x))
    .reduce((soma, x) => soma + pesos.capacidade * (x in frequencias ? 0.5 + (1 - frequencias[x]) : 1), 0);

  const areasDaPessoa = new Set(p.areas.flatMap((a) => AREAS[a] ?? []));
  porCriterio.areas = f.areasParaAprender.filter((x) => areasDaPessoa.has(x)).length * pesos.area;

  const clientes = new Set(p.publicoDesejado.flatMap((x) => CLIENTES[x] ?? []));
  porCriterio.cliente = clientes.has(f.clienteTipico) ? pesos.cliente : f.clienteTipico === "misto" && clientes.size > 0 ? pesos.cliente / 2 : 0;

  const principal = f.comoGanha[0];
  porCriterio.entrega = p.entrega.some((e) => {
    const alvo = ENTREGAS[e];
    return !!alvo && ((principal && alvo.ganha?.includes(principal)) || alvo.familia?.includes(f.familia));
  })
    ? pesos.entrega
    : 0;

  porCriterio.disciplina = f.disciplinasQueAjudam.some((d) => p.disciplinas.includes(d)) ? pesos.disciplina : 0;
  porCriterio.canal = f.canaisDoPrimeiroCliente.some((x) => p.canais.includes(x)) ? pesos.canal : 0;

  let prioridade = 0;
  if (p.prioridade === "comecar_rapido") {
    if (f.dificuldadeParaIniciante !== "exigente") prioridade += 1;
    if (ORDEM_INVESTIMENTO.indexOf(f.investimentoInicial) <= 1) prioridade += 1;
    if (f.horasSemanaInicio.minimo <= 8) prioridade += 1;
    if (f.semanasAtePrimeiraReceita === "ate_4") prioridade += 2;
    else if (f.semanasAtePrimeiraReceita === "de_5_a_8") prioridade += 1;
  } else if (p.prioridade === "crescer_mais" && (c.remuneracaoEstimada ?? 0) >= 12000) {
    prioridade += 2;
  }
  porCriterio.prioridade = prioridade * pesos.prioridade;

  porCriterio.expor = p.evitaSeExpor ? (f.exigeAparecer === "alta" ? -pesos.exporEvitado : f.exigeAparecer === "media" ? -pesos.exporEvitado / 2 : 0) : 0;
  porCriterio.rendaVariavel = p.evitaRendaVariavel ? (f.recorrencia === "avulsa" ? -pesos.rendaVariavelEvitada : f.recorrencia === "mista" ? -pesos.rendaVariavelEvitada / 2 : 0) : 0;
  porCriterio.iniciante = p.jaCobrou === "nunca" && f.dificuldadeParaIniciante === "exigente" ? -pesos.iniciante : 0;
  porCriterio.lugar =
    p.cidadePequenaPresencial && f.formatoEntrega !== "remoto"
      ? f.dependenciaDeLugar === "cidade_grande"
        ? -pesos.lugar
        : f.dependenciaDeLugar === "mercado_local"
          ? -pesos.lugar / 2
          : 0
      : 0;
  // As horas não eliminam: o plano começa por um experimento pequeno. Quem tem menos tempo que o piloto da ideia só perde um pouco de pontos.
  porCriterio.horas = p.horasMaximas !== null && f.horasSemanaInicio.minimo > p.horasMaximas ? -pesos.horas : 0;
  porCriterio.ritmo = p.horasMaximas !== null && f.horasRitmoNormal.minimo > p.horasMaximas ? -pesos.ritmo : 0;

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
  const frequencias = frequenciaDasCapacidades(candidatos);
  const todos = candidatos.map((c) => ({ candidato: c, pontos: pontuar(c, perfil, pesos, frequencias) }));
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
