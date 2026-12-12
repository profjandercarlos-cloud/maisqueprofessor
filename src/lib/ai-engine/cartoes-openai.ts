import { z } from "zod";
import { openai } from "./openai-client";
import { CARTOES_SYSTEM_PROMPT } from "./cartoes-prompt";
import { logAiUsage } from "./log-ai-usage";
import type { ConteudoIdeia } from "@/lib/ideias/conteudo";
import type { FichaIdeia } from "@/lib/ideias/ficha";

// Segunda etapa da rodada do catálogo: escreve os textos só dos negócios escolhidos, lendo a ficha
// completa de cada um (a escolha, na primeira etapa, lê só o resumo de todos).
export const MODELO_DOS_CARTOES = "gpt-5.6-sol";

const textosSchema = z.object({
  id: z.string(),
  explicacao: z.string().min(40),
  aFavor: z.string().min(10),
  comoGanhaDinheiro: z.string().min(20),
  seuComeco: z.string().min(30),
  desafios: z.string().min(15),
});
const respostaSchema = z.object({ cartoes: z.array(textosSchema) });

export type TextosDoCartao = z.infer<typeof textosSchema>;

const str = { type: "string" } as const;
const JSON_SCHEMA = {
  type: "object",
  properties: {
    cartoes: {
      type: "array",
      items: {
        type: "object",
        properties: { id: str, explicacao: str, aFavor: str, comoGanhaDinheiro: str, seuComeco: str, desafios: str },
        required: ["id", "explicacao", "aFavor", "comoGanhaDinheiro", "seuComeco", "desafios"],
        additionalProperties: false,
      },
    },
  },
  required: ["cartoes"],
  additionalProperties: false,
} as const;

export type NegocioParaEscrever = { id: string; nome: string; conteudo: ConteudoIdeia; ficha: FichaIdeia };

export async function escreverCartoesOpenAI(args: {
  perfilDaPessoa: string;
  negocios: NegocioParaEscrever[];
}): Promise<TextosDoCartao[]> {
  const negocios = args.negocios.map(({ id, nome, conteudo: c, ficha }) => ({
    id,
    nome,
    oQueAEmpresaFaz: c.empresaFaz.descricao,
    exemplo: c.empresaFaz.exemplo,
    focoDeReceita: c.empresaFaz.focoLucratividade,
    fontesDeReceita: c.cincoAnos.simulacao.receitas.map((r) => r.descricao),
    primeiroServico: `${c.primeiroServico.oferta} ${c.primeiroServico.plano}`,
    exigeVender: ficha.exigeVender,
    barreiraTecnica: ficha.barreiraTecnica,
    horasPorSemanaNoComeco: ficha.horasSemanaInicio,
  }));

  const completion = await openai.chat.completions.create({
    model: MODELO_DOS_CARTOES,
    max_completion_tokens: 10000,
    messages: [
      { role: "system", content: CARTOES_SYSTEM_PROMPT },
      { role: "user", content: `PERFIL DA PESSOA\n${args.perfilDaPessoa}\n\nNEGÓCIOS\n${JSON.stringify(negocios, null, 1)}` },
    ],
    response_format: { type: "json_schema", json_schema: { name: "cartoes", strict: true, schema: JSON_SCHEMA } },
  });
  await logAiUsage("cartoes-catalogo", MODELO_DOS_CARTOES, completion.usage);

  const content = completion.choices[0]?.message?.content;
  if (!content) throw new Error("Resposta da OpenAI (cartões) não contém texto.");
  return respostaSchema.parse(JSON.parse(content)).cartoes;
}

// Sem a IA (falha ou item ausente): textos montados direto do catálogo, sem nada sobre a pessoa.
export function textosDoCatalogo(n: NegocioParaEscrever): TextosDoCartao {
  const c = n.conteudo;
  return {
    id: n.id,
    explicacao: `${c.empresaFaz.descricao} Por exemplo: ${c.empresaFaz.exemplo}`,
    aFavor: "",
    comoGanhaDinheiro: c.empresaFaz.focoLucratividade,
    seuComeco: c.primeiroServico.oferta,
    desafios:
      n.ficha.exigeVender === "alta"
        ? "Conquistar os primeiros clientes e aprender a oferecer o serviço."
        : "Aprender na prática o que este serviço pede e delimitar bem o primeiro trabalho.",
  };
}

// Os textos vão para colunas que o motor de plano já lê.
export function colunasDoCartao(t: TextosDoCartao) {
  return {
    comoFunciona: t.explicacao,
    porQueCombinaComVoce: t.aFavor,
    comoGerarReceita: t.comoGanhaDinheiro,
    primeiraValidacao: t.seuComeco,
    pontoDeAtencao: t.desafios,
  };
}
