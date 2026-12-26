import { z } from "zod";
import { openai } from "./openai-client";
import { SELECAO_SYSTEM_PROMPT } from "./selecao-catalogo-prompt";
import { logAiUsage } from "./log-ai-usage";
import { CLIENTES, FAMILIAS, RECORRENCIAS } from "@/lib/ideias/ficha";
import type { CandidatoDoCatalogo } from "@/lib/rodadas/candidatos";
import { MOTIVOS_DE_DISPENSA, type MotivoDeDispensa } from "@/lib/rodadas/regras";

// Achar o fio condutor e escolher entre dezenas de opções pede julgamento: o modelo forte. Roda poucas
// vezes por pessoa (no máximo duas rodadas do catálogo), e é uma única chamada por rodada.
export const MODELO_DA_SELECAO = "gpt-5.6-sol";

const rotulo = (lista: readonly { value: string; label: string }[], v: string) => lista.find((x) => x.value === v)?.label ?? v;

// Uma linha por ideia: o nome, a descrição curta e as etiquetas que a IA precisa para respeitar o que a
// pessoa disse. Curta de propósito (cerca de 50 tokens): assim o catálogo inteiro cabe numa leitura.
export function linhaDoCandidato(c: CandidatoDoCatalogo): string {
  const f = c.ficha;
  return [
    `[${c.origemId}] ${c.nome}${c.resumo ? ` — ${c.resumo}` : ""}`,
    `família: ${rotulo(FAMILIAS, f.familia)}`,
    `cliente: ${rotulo(CLIENTES, f.clienteTipico)}`,
    `receita: ${rotulo(RECORRENCIAS, f.recorrencia).split(" (")[0].toLowerCase()}`,
    `aparecer: ${f.exigeAparecer}`,
    `remuneração estimada em 5 anos (simulação): R$ ${Math.round(c.remuneracaoEstimada ?? 0)}`,
  ].join(" | ");
}

const BASES = ["FORTE", "MODERADO", "EXPLORATORIO"] as const;

const escolhaSchema = z.object({
  id: z.string(),
  melhorCombinacao: z.boolean(),
  baseNoHistorico: z.enum(BASES),
});
export type EscolhaDoCatalogo = z.infer<typeof escolhaSchema>;

export type FioCondutor = {
  nome: string;
  explicacao: string;
  evidencias: string[];
  /** O que a pessoa consegue fazer com este fio (ausente em rodadas antigas). */
  habilidades?: string[];
  /** O segundo fio, quando há mais de um com peso parecido; null se não houver. */
  nichoSecundario: string | null;
};

const fioSchema = z.object({
  nome: z.string().min(1),
  explicacao: z.string().min(1),
  evidencias: z.array(z.string()),
  habilidades: z.array(z.string()),
  fioSecundario: z.string(),
});

const respostaSchema = z.object({
  fioCondutor: fioSchema,
  primeiroFunil: z.array(z.object({ id: z.string() }).passthrough()),
  segundoFunil: z.array(z.string()),
  escolhas: z.array(escolhaSchema.extend({ comoOFioAparece: z.string().optional(), emQueSeDiferencia: z.string().optional() })),
});

const str = { type: "string" } as const;
const JSON_SCHEMA = {
  type: "object",
  properties: {
    fioCondutor: {
      type: "object",
      properties: { nome: str, explicacao: str, habilidades: { type: "array", items: str }, evidencias: { type: "array", items: str }, fioSecundario: str },
      required: ["nome", "explicacao", "habilidades", "evidencias", "fioSecundario"],
      additionalProperties: false,
    },
    primeiroFunil: {
      type: "array",
      items: { type: "object", properties: { id: str, comoOFioAparece: str }, required: ["id", "comoOFioAparece"], additionalProperties: false },
    },
    segundoFunil: { type: "array", items: str },
    escolhas: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: str,
          melhorCombinacao: { type: "boolean" },
          baseNoHistorico: { type: "string", enum: [...BASES] },
          comoOFioAparece: str,
          emQueSeDiferencia: str,
        },
        required: ["id", "melhorCombinacao", "baseNoHistorico", "comoOFioAparece", "emQueSeDiferencia"],
        additionalProperties: false,
      },
    },
  },
  required: ["fioCondutor", "primeiroFunil", "segundoFunil", "escolhas"],
  additionalProperties: false,
} as const;

export type EntradaDaSelecao = {
  perfilDaPessoa: string; // formatDiagnosticInput(diagnostic)
  candidatos: CandidatoDoCatalogo[];
  quantidade: number;
  guardados: string[]; // nomes dos negócios que ela já guardou
  motivos: MotivoDeDispensa[];
  textosDosMotivos?: string[]; // o que a pessoa escreveu em "Outro motivo"
  afrouxouRestricoes: boolean;
  /** O fio da primeira rodada: na troca de ideias ele não muda. */
  fioJaIdentificado?: FioCondutor | null;
};

export type ResultadoDaSelecao = {
  escolhas: EscolhaDoCatalogo[];
  fio: FioCondutor;
  /** Os ids que a IA deixou no segundo funil sem escolher: reservas para o código trocar, se precisar. */
  reservas: string[];
};

// Tamanhos dos funis: 15, 10 e 5 para cinco vagas; proporcionais para menos vagas.
export function tamanhosDosFunis(quantidade: number, disponiveis: number): { primeiro: number; segundo: number } {
  const segundo = Math.min(Math.max(quantidade * 2, quantidade), 10, disponiveis);
  const primeiro = Math.min(Math.max(quantidade * 3, segundo), 15, disponiveis);
  return { primeiro, segundo };
}

export async function escolherNoCatalogoOpenAI(entrada: EntradaDaSelecao): Promise<ResultadoDaSelecao> {
  const { primeiro, segundo } = tamanhosDosFunis(entrada.quantidade, entrada.candidatos.length);
  const partes = [
    `PERFIL DA PESSOA (respostas do diagnóstico)\n${entrada.perfilDaPessoa}`,
    `QUANTIDADE PEDIDA: ${entrada.quantidade}\nPRIMEIRO FUNIL: ${primeiro} negócios\nSEGUNDO FUNIL: ${segundo} negócios`,
  ];
  if (entrada.fioJaIdentificado) {
    partes.push(
      `FIO CONDUTOR JÁ IDENTIFICADO (use este; não procure outro)\nNome: ${entrada.fioJaIdentificado.nome}\nExplicação: ${entrada.fioJaIdentificado.explicacao}`,
    );
  }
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
      "ATENÇÃO: sobraram poucas opções dentro das condições da pessoa. Alguns negócios abaixo podem exigir um pouco mais (investimento, presença, idioma). Se escolher um assim, diga isso com clareza no emQueSeDiferencia.",
    );
  }
  partes.push(`CATÁLOGO (${entrada.candidatos.length} negócios)\n${entrada.candidatos.map(linhaDoCandidato).join("\n")}`);

  const completion = await openai.chat.completions.create({
    model: MODELO_DA_SELECAO,
    max_completion_tokens: 14000,
    messages: [
      { role: "system", content: SELECAO_SYSTEM_PROMPT },
      { role: "user", content: partes.join("\n\n") },
    ],
    response_format: { type: "json_schema", json_schema: { name: "selecao_catalogo", strict: true, schema: JSON_SCHEMA } },
  });
  await logAiUsage("selecao-catalogo", MODELO_DA_SELECAO, completion.usage);

  const content = completion.choices[0]?.message?.content;
  if (!content) throw new Error("Resposta da OpenAI (seleção do catálogo) não contém texto.");
  const r = respostaSchema.parse(JSON.parse(content));

  const fio: FioCondutor = entrada.fioJaIdentificado ?? {
    nome: r.fioCondutor.nome.trim(),
    explicacao: r.fioCondutor.explicacao.trim(),
    habilidades: r.fioCondutor.habilidades.map((h) => h.trim()).filter(Boolean).slice(0, 5),
    evidencias: r.fioCondutor.evidencias.map((e) => e.trim()).filter(Boolean),
    nichoSecundario: r.fioCondutor.fioSecundario.trim() || null,
  };
  const escolhidos = new Set(r.escolhas.map((e) => e.id));
  return {
    escolhas: r.escolhas.map((e) => ({ id: e.id, melhorCombinacao: e.melhorCombinacao, baseNoHistorico: e.baseNoHistorico })),
    fio,
    reservas: r.segundoFunil.filter((id) => !escolhidos.has(id)),
  };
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
