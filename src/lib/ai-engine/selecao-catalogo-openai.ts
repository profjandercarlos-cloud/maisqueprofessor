import { z } from "zod";
import { openai } from "./openai-client";
import { SELECAO_SYSTEM_PROMPT } from "./selecao-catalogo-prompt";
import { logAiUsage } from "./log-ai-usage";
import {
  CLIENTES,
  DEPENDENCIAS_DE_LUGAR,
  DIFICULDADES,
  DISTANCIAS,
  EVIDENCIAS,
  FAMILIAS,
  FORMALIZACOES,
  FORMATOS,
  INVESTIMENTOS,
  NIVEIS,
  PRAZOS_PRIMEIRA_RECEITA,
  RECORRENCIAS,
} from "@/lib/ideias/ficha";
import type { CandidatoDoCatalogo } from "@/lib/rodadas/candidatos";
import { MOTIVOS_DE_DISPENSA, type MotivoDeDispensa } from "@/lib/rodadas/regras";

// Escolher e justificar entre ~100 opções pede julgamento: o modelo forte. Roda poucas vezes por
// pessoa (no máximo duas rodadas do catálogo), e é uma única chamada por rodada.
export const MODELO_DA_SELECAO = "gpt-5.6-sol";

const rotulo = (lista: readonly { value: string; label: string }[], v: string) => lista.find((x) => x.value === v)?.label ?? v;

// Uma linha por ideia, com o que a IA precisa para casar com a pessoa (as fichas do catálogo).
export function linhaDoCandidato(c: CandidatoDoCatalogo): string {
  const f = c.ficha;
  const h = f.horasSemanaInicio;
  return [
    `[${c.origemId}] ${c.nome}`,
    `família: ${rotulo(FAMILIAS, f.familia)}`,
    `cliente: ${rotulo(CLIENTES, f.clienteTipico)}`,
    `formato: ${rotulo(FORMATOS, f.formatoEntrega)}`,
    `vender: ${rotulo(NIVEIS, f.exigeVender)}`,
    `se expor: ${rotulo(NIVEIS, f.exigeAparecer)}`,
    `técnica: ${rotulo(NIVEIS, f.barreiraTecnica)}`,
    `investimento inicial: ${rotulo(INVESTIMENTOS, f.investimentoInicial)}`,
    `horas/semana no piloto: ${h.minimo}-${h.maximo}`,
    `horas/semana no ritmo normal: ${f.horasRitmoNormal.minimo}-${f.horasRitmoNormal.maximo}`,
    `receita: ${rotulo(RECORRENCIAS, f.recorrencia)}`,
    `tempo até a primeira receita: ${rotulo(PRAZOS_PRIMEIRA_RECEITA, f.semanasAtePrimeiraReceita)}`,
    `primeiro cliente costuma vir de: ${f.canaisDoPrimeiroCliente.join(", ")}`,
    `disciplinas que ajudam: ${f.disciplinasQueAjudam.length ? f.disciplinasQueAjudam.join(", ") : "qualquer uma"}`,
    `formalização: ${rotulo(FORMALIZACOES, f.formalizacao)}`,
    `lugar: ${rotulo(DEPENDENCIAS_DE_LUGAR, f.dependenciaDeLugar)}`,
    `evidência de demanda: ${rotulo(EVIDENCIAS, f.evidenciaDeDemanda)}`,
    `outro idioma: ${f.exigeOutroIdioma ? "sim" : "não"}`,
    `distância da educação: ${rotulo(DISTANCIAS, f.distanciaDaEducacao)}`,
    `para iniciante: ${rotulo(DIFICULDADES, f.dificuldadeParaIniciante)}`,
    `remuneração mensal estimada do dono em 5 anos (simulação): R$ ${Math.round(c.remuneracaoEstimada ?? 0)}`,
    `capacidades: ${f.capacidades.join(", ")}`,
    `áreas: ${f.areasParaAprender.join(", ")}`,
    `perfil: ${f.perfilCompacto}`,
  ].join(" | ");
}

const BASES = ["FORTE", "MODERADO", "EXPLORATORIO"] as const;

const escolhaSchema = z.object({
  id: z.string(),
  melhorCombinacao: z.boolean(),
  baseNoHistorico: z.enum(BASES),
});
const respostaSchema = z.object({ escolhas: z.array(escolhaSchema) });

export type EscolhaDoCatalogo = z.infer<typeof escolhaSchema>;

const str = { type: "string" } as const;
const JSON_SCHEMA = {
  type: "object",
  properties: {
    escolhas: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: str,
          melhorCombinacao: { type: "boolean" },
          baseNoHistorico: { type: "string", enum: [...BASES] },
        },
        required: ["id", "melhorCombinacao", "baseNoHistorico"],
        additionalProperties: false,
      },
    },
  },
  required: ["escolhas"],
  additionalProperties: false,
} as const;

export type EntradaDaSelecao = {
  perfilDaPessoa: string; // formatDiagnosticInput(diagnostic, "A")
  candidatos: CandidatoDoCatalogo[];
  quantidade: number;
  guardados: string[]; // nomes dos negócios que ela já guardou
  motivos: MotivoDeDispensa[];
  textosDosMotivos?: string[]; // o que a pessoa escreveu em "Outro motivo"
  afrouxouRestricoes: boolean;
};

export async function escolherNoCatalogoOpenAI(entrada: EntradaDaSelecao): Promise<EscolhaDoCatalogo[]> {
  const partes = [
    `PERFIL DA PESSOA (respostas do diagnóstico)\n${entrada.perfilDaPessoa}`,
    `QUANTIDADE A ESCOLHER: ${entrada.quantidade}`,
  ];
  if (entrada.guardados.length > 0) {
    partes.push(`NEGÓCIOS QUE A PESSOA JÁ GUARDOU (escolha algo diferente ou complementar):\n- ${entrada.guardados.join("\n- ")}`);
  }
  if (entrada.motivos.length > 0) {
    partes.push(
      `MOTIVOS PELOS QUAIS A PESSOA DISPENSOU NEGÓCIOS DA RODADA ANTERIOR:\n- ${entrada.motivos
        .map((m) => MOTIVOS_DE_DISPENSA.find((x) => x.value === m)?.label ?? m)
        .join("\n- ")}`,
    );
  }
  if (entrada.textosDosMotivos?.length) {
    partes.push(`O QUE A PESSOA ESCREVEU AO DISPENSAR:\n- ${entrada.textosDosMotivos.join("\n- ")}`);
  }
  if (entrada.afrouxouRestricoes) {
    partes.push(
      "ATENÇÃO: sobraram poucas opções dentro das condições da pessoa. Alguns negócios abaixo podem exigir um pouco mais (investimento, presença, idioma). Se escolher um assim, diga isso com clareza no pontoDeAtencao.",
    );
  }
  partes.push(`CATÁLOGO (${entrada.candidatos.length} negócios)\n${entrada.candidatos.map(linhaDoCandidato).join("\n")}`);

  const completion = await openai.chat.completions.create({
    model: MODELO_DA_SELECAO,
    max_completion_tokens: 8000,
    messages: [
      { role: "system", content: SELECAO_SYSTEM_PROMPT },
      { role: "user", content: partes.join("\n\n") },
    ],
    response_format: { type: "json_schema", json_schema: { name: "selecao_catalogo", strict: true, schema: JSON_SCHEMA } },
  });
  await logAiUsage("selecao-catalogo", MODELO_DA_SELECAO, completion.usage);

  const content = completion.choices[0]?.message?.content;
  if (!content) throw new Error("Resposta da OpenAI (seleção do catálogo) não contém texto.");
  return respostaSchema.parse(JSON.parse(content)).escolhas;
}

// Valida o que a IA devolveu: só ids do catálogo oferecido, sem repetir, no máximo a quantidade
// pedida, e exatamente uma "melhor combinação" (a primeira, se ela marcou mais de uma ou nenhuma).
export function validarEscolhas(
  escolhas: EscolhaDoCatalogo[],
  candidatos: CandidatoDoCatalogo[],
  quantidade: number,
): EscolhaDoCatalogo[] {
  const permitidos = new Set(candidatos.map((c) => c.origemId));
  const vistos = new Set<string>();
  const validas: EscolhaDoCatalogo[] = [];
  for (const e of escolhas) {
    if (!permitidos.has(e.id) || vistos.has(e.id)) continue;
    vistos.add(e.id);
    validas.push(e);
    if (validas.length === quantidade) break;
  }
  const melhor = validas.findIndex((e) => e.melhorCombinacao);
  return validas.map((e, i) => ({ ...e, melhorCombinacao: i === (melhor === -1 ? 0 : melhor) }));
}
