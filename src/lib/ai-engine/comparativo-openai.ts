import { z } from "zod";
import { openai } from "./openai-client";
import { logAiUsage } from "./log-ai-usage";
import { comparativoSchema, type DadosComparativos } from "@/lib/rodadas/comparativo";

// Classificação curta dos negócios da criação livre, nos mesmos critérios da ficha do catálogo, para
// entrarem na tabela comparativa. Tarefa simples: o modelo leve basta.
const MODELO = "gpt-5.6-luna";

const SYSTEM = `Classifique cada negócio para um professor que está começando, pensando no PRIMEIRO serviço (um teste pequeno), não na empresa pronta.
- horasMin e horasMax: horas por semana realistas para o primeiro teste (1 a 60).
- investimento: o mínimo para começar: SEM_INVESTIMENTO, ATE_300, DE_300_A_1000 ou ACIMA_DE_1000 (reais).
- vender: o quanto precisa prospectar e vender (baixa, media, alta).
- tecnica: o quanto exige conhecimento técnico específico (baixa, media, alta).
- formato: remoto, presencial ou hibrido.
Na dúvida, escolha o mais exigente. Responda só o JSON, com o mesmo id recebido.`;

const nivel = { type: "string", enum: ["baixa", "media", "alta"] } as const;
const JSON_SCHEMA = {
  type: "object",
  properties: {
    itens: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          horasMin: { type: "number" },
          horasMax: { type: "number" },
          investimento: { type: "string", enum: ["SEM_INVESTIMENTO", "ATE_300", "DE_300_A_1000", "ACIMA_DE_1000"] },
          vender: nivel,
          tecnica: nivel,
          formato: { type: "string", enum: ["remoto", "presencial", "hibrido"] },
        },
        required: ["id", "horasMin", "horasMax", "investimento", "vender", "tecnica", "formato"],
        additionalProperties: false,
      },
    },
  },
  required: ["itens"],
  additionalProperties: false,
} as const;

export async function classificarNegociosOpenAI(
  negocios: { id: string; titulo: string; comoFunciona: string; primeiraValidacao: string; pontoDeAtencao: string }[],
): Promise<Map<string, DadosComparativos>> {
  const completion = await openai.chat.completions.create({
    model: MODELO,
    max_completion_tokens: 4000,
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: JSON.stringify(negocios, null, 1) },
    ],
    response_format: { type: "json_schema", json_schema: { name: "comparativo", strict: true, schema: JSON_SCHEMA } },
  });
  await logAiUsage("comparativo-negocios", MODELO, completion.usage);
  const content = completion.choices[0]?.message?.content;
  if (!content) throw new Error("Resposta da OpenAI (comparativo) não contém texto.");

  const itens = z.object({ itens: z.array(comparativoSchema.extend({ id: z.string() })) }).parse(JSON.parse(content)).itens;
  return new Map(itens.map(({ id, ...dados }) => [id, dados]));
}
