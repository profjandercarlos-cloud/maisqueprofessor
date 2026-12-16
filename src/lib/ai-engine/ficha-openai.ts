import { openai } from "./openai-client";
import { FICHA_SYSTEM_PROMPT } from "./ficha-prompt";
import { logAiUsage } from "./log-ai-usage";
import {
  AREAS_VALORES,
  CANAIS,
  CAPACIDADES_VALORES,
  CLIENTES,
  DEPENDENCIAS_DE_LUGAR,
  DIFICULDADES,
  DISCIPLINAS,
  DISTANCIAS,
  FAMILIAS,
  FICHA_FORMATO,
  FICHA_VERSAO,
  FORMALIZACOES,
  PRAZOS_PRIMEIRA_RECEITA,
  RECORRENCIAS,
  evidenciaDasFontes,
  FORMATOS,
  GANHOS,
  INVESTIMENTOS,
  NIVEIS,
  fichaSchema,
  type FichaIdeia,
} from "@/lib/ideias/ficha";
import type { ConteudoIdeia } from "@/lib/ideias/conteudo";

// Tarefa de classificação, sem criatividade: o modelo leve basta (mesmo usado no resumo de conferência).
const MODELO_DA_FICHA = "gpt-5.6-luna";

const enumDe = (l: readonly { value: string }[]) => ({ type: "string", enum: l.map((x) => x.value) });

const faixaDeHoras = {
  type: "object",
  properties: { minimo: { type: "number" }, maximo: { type: "number" } },
  required: ["minimo", "maximo"],
  additionalProperties: false,
} as const;

const JSON_SCHEMA = {
  type: "object",
  properties: {
    familia: enumDe(FAMILIAS),
    clienteTipico: enumDe(CLIENTES),
    formatoEntrega: enumDe(FORMATOS),
    capacidades: { type: "array", items: { type: "string", enum: [...CAPACIDADES_VALORES] } },
    areasParaAprender: { type: "array", items: { type: "string", enum: [...AREAS_VALORES] } },
    exigeVender: enumDe(NIVEIS),
    exigeAparecer: enumDe(NIVEIS),
    barreiraTecnica: enumDe(NIVEIS),
    investimentoInicial: enumDe(INVESTIMENTOS),
    horasSemanaInicio: faixaDeHoras,
    horasRitmoNormal: faixaDeHoras,
    exigeOutroIdioma: { type: "boolean" },
    distanciaDaEducacao: enumDe(DISTANCIAS),
    dificuldadeParaIniciante: enumDe(DIFICULDADES),
    especialidadesRelacionadas: { type: "array", items: { type: "string" } },
    perfilCompacto: { type: "string" },
    comoGanha: { type: "array", items: { type: "string", enum: GANHOS.map((g) => g.value) } },
    recorrencia: enumDe(RECORRENCIAS),
    semanasAtePrimeiraReceita: enumDe(PRAZOS_PRIMEIRA_RECEITA),
    canaisDoPrimeiroCliente: { type: "array", items: { type: "string", enum: CANAIS.map((c) => c.value) } },
    disciplinasQueAjudam: { type: "array", items: { type: "string", enum: DISCIPLINAS.map((d) => d.value) } },
    formalizacao: enumDe(FORMALIZACOES),
    dependenciaDeLugar: enumDe(DEPENDENCIAS_DE_LUGAR),
  },
  required: [
    "familia", "clienteTipico", "formatoEntrega", "capacidades", "areasParaAprender", "exigeVender",
    "exigeAparecer", "barreiraTecnica", "investimentoInicial", "horasSemanaInicio", "exigeOutroIdioma",
    "distanciaDaEducacao", "dificuldadeParaIniciante", "especialidadesRelacionadas", "perfilCompacto", "comoGanha",
    "horasRitmoNormal", "recorrencia", "semanasAtePrimeiraReceita", "canaisDoPrimeiroCliente", "disciplinasQueAjudam",
    "formalizacao", "dependenciaDeLugar",
  ],
  additionalProperties: false,
} as const;

export async function gerarFichaOpenAI(args: { categoria: string; conteudo: ConteudoIdeia; fontes: number }): Promise<FichaIdeia> {
  const { categoria, conteudo: c, fontes } = args;
  const dados = {
    nome: c.nome,
    categoria,
    resumo: c.resumo,
    oQueAEmpresaFaz: c.empresaFaz.descricao,
    exemploPratico: c.empresaFaz.exemplo,
    focoDeLucratividade: c.empresaFaz.focoLucratividade,
    primeiroServico: { oferta: c.primeiroServico.oferta, plano: c.primeiroServico.plano, escopo: c.primeiroServico.observacaoEscopo },
    cenarioDeCincoAnos: {
      estrutura: c.cincoAnos.estrutura,
      horasSemanaDoDono: c.cincoAnos.horasSemana,
      custos: c.cincoAnos.simulacao.custos.map((x) => x.descricao),
      receitas: c.cincoAnos.simulacao.receitas.map((x) => x.descricao),
    },
  };

  const completion = await openai.chat.completions.create({
    model: MODELO_DA_FICHA,
    max_completion_tokens: 5000,
    messages: [
      { role: "system", content: FICHA_SYSTEM_PROMPT },
      { role: "user", content: `IDEIA\n${JSON.stringify(dados, null, 1)}` },
    ],
    response_format: { type: "json_schema", json_schema: { name: "ficha_ideia", strict: true, schema: JSON_SCHEMA } },
  });
  await logAiUsage("ficha-ideia-negocio", MODELO_DA_FICHA, completion.usage);

  const content = completion.choices[0]?.message?.content;
  if (!content) throw new Error("Resposta da OpenAI (ficha da ideia) não contém texto.");
  const ficha = fichaSchema.parse({
    versao: FICHA_VERSAO,
    formato: FICHA_FORMATO,
    ...JSON.parse(content),
    evidenciaDeDemanda: evidenciaDasFontes(fontes),
  });
  for (const campo of ["horasSemanaInicio", "horasRitmoNormal"] as const) {
    const h = ficha[campo];
    if (h.minimo > h.maximo) ficha[campo] = { minimo: h.maximo, maximo: h.minimo };
  }
  // O ritmo normal nunca é menor que o piloto.
  const piloto = ficha.horasSemanaInicio;
  const ritmo = ficha.horasRitmoNormal;
  if (ritmo.minimo < piloto.minimo || ritmo.maximo < piloto.maximo) {
    ficha.horasRitmoNormal = { minimo: Math.max(ritmo.minimo, piloto.minimo), maximo: Math.max(ritmo.maximo, piloto.maximo) };
  }
  return ficha;
}
