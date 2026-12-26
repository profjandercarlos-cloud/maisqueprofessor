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
  titulo: z.string().min(10),
  habilidade: z.string().min(10),
  explicacao: z.string().min(40),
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
        properties: { id: str, titulo: str, habilidade: str, explicacao: str, comoGanhaDinheiro: str, seuComeco: str, desafios: str },
        required: ["id", "titulo", "habilidade", "explicacao", "comoGanhaDinheiro", "seuComeco", "desafios"],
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
  fio: { nome: string; explicacao: string; habilidades?: string[] } | null;
  /** Textos de habilidade dos cartões que a pessoa manteve, para os novos não repetirem. */
  habilidadesJaUsadas: string[];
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
  }));

  const habilidades = args.fio?.habilidades?.length ? `\nHABILIDADES DO FIO\n${args.fio.habilidades.map((h) => `- ${h}`).join("\n")}` : "";
  const fio = args.fio ? `FIO CONDUTOR\n${args.fio.nome}. ${args.fio.explicacao}${habilidades}\n\n` : "";
  const usadas = args.habilidadesJaUsadas.length
    ? `HABILIDADES JÁ USADAS EM OUTROS CARTÕES\n${args.habilidadesJaUsadas.map((h) => `- ${h}`).join("\n")}\n\n`
    : "";
  const completion = await openai.chat.completions.create({
    model: MODELO_DOS_CARTOES,
    max_completion_tokens: 10000,
    messages: [
      { role: "system", content: CARTOES_SYSTEM_PROMPT },
      { role: "user", content: `${fio}${usadas}PERFIL DA PESSOA\n${args.perfilDaPessoa}\n\nNEGÓCIOS\n${JSON.stringify(negocios, null, 1)}` },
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
    titulo: "",
    habilidade: "",
    explicacao: `${c.empresaFaz.descricao} Por exemplo: ${c.empresaFaz.exemplo}`,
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
    // O título em forma de ação fica em "subtitulo"; vazio, o cartão mostra o nome do negócio.
    subtitulo: t.titulo,
    comoFunciona: t.explicacao,
    porQueCombinaComVoce: t.habilidade,
    comoGerarReceita: t.comoGanhaDinheiro,
    primeiraValidacao: t.seuComeco,
    pontoDeAtencao: t.desafios,
  };
}
