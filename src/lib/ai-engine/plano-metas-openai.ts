// Plano em três metas: a estrutura é fixa (src/lib/plano/estrutura.ts). A IA escreve apenas o que
// muda de um negócio para outro: com quem falar, o que perguntar, o que propor e o que entregar.
import { z } from "zod";
import { openai, OPENAI_GENERATION_MODEL } from "./openai-client";
import { logAiUsage } from "./log-ai-usage";
import type { TextosDoNegocio } from "@/lib/plano/estrutura";

const SYSTEM_PROMPT = `Você adapta o plano de ações do produto "Renda Além da Sala" a um negócio que um professor escolheu. O professor faz tudo sozinho, sem acompanhamento, enquanto mantém o trabalho atual.

O plano já tem uma estrutura fixa de três metas: (1) conversar com quem pode ter a necessidade e avaliar; (2) usar o aprendizado numa nova tentativa, com uma proposta pequena ou uma nova conversa; (3) aprofundar, com entrega combinada, esclarecimento, revisão ou nova abordagem. Você NÃO escreve as ações nem a estrutura. Você escreve só os textos que dependem deste negócio.

## Regras

- Use apenas o que foi informado sobre a pessoa e o negócio. Nunca invente experiência, contato, fato ou norma.
- NUNCA informe preço, custo, faixa de valor, ganho, quantidade de vendas ou prazo em dias. O professor calcula o preço na aula do curso.
- Comece PEQUENO: a proposta e a entrega são uma versão reduzida, que uma pessoa sozinha faz com o tempo e os recursos informados. Nunca a empresa inteira.
- Respeite o orçamento: sem investimento, só o que a pessoa já tem e ferramentas gratuitas.
- Diga quem usa e quem paga. Se forem pessoas diferentes (ex.: o aluno usa, o responsável paga), diga isso.
- Se o negócio vende um produto ou material, a proposta pode ser mostrar uma amostra e a entrega pode ser um uso de teste.
- Nunca proponha trabalho gratuito sem retorno combinado, nem dados pessoais de terceiros.
- Português do Brasil simples, segunda pessoa, frases curtas, sem jargão, sem travessões, sem promessa de resultado.

## Campos

- resumo.por_que_esse_plano: 2 frases ligando o negócio ao que a pessoa informou.
- resumo.versao_pequena: 1 frase com o serviço, produto ou atividade pequena pela qual começar.
- resumo.objetivo_geral: 1 frase sobre o que a primeira experiência quer descobrir.
- publico.quem_abordar: 1 frase com o tipo de pessoa ou pequeno negócio a procurar.
- publico.quem_usa_e_quem_paga: 1 frase.
- publico.onde_encontrar: 1 frase, ligada ao que a pessoa consegue alcançar.
- meta1.pergunta: a pergunta que a primeira conversa investiga.
- meta1.suposicao: o que se acredita e precisa ser verificado, 1 frase.
- meta1.perguntas_da_conversa: exatamente 4 perguntas sobre fatos que já aconteceram. Nunca "você compraria?".
- meta1.convite: mensagem curta pedindo a conversa.
- proposta.o_que_oferecer: 1 a 2 frases, começando por verbo, dizendo o que preparar na proposta.
- proposta.o_que_informar: 3 a 5 itens curtos que a proposta deve dizer (sem valor de preço).
- proposta.mensagem_exemplo: mensagem curta apresentando a proposta.
- piloto.entrega: 1 a 2 frases, começando por verbo, com a entrega concreta e pequena.
- piloto.como_testar: 1 frase com a quantidade ou condição de uso a testar (ex.: aplicar em cinco pedidos).
- piloto.o_que_observar: 1 informação que dá para conferir durante o uso.
- abordagem.outras_formas: 2 a 3 outros caminhos para chegar a esse público.
- duvidas_provaveis: 2 a 4 dúvidas que a pessoa pode ter sobre a proposta.

## Encaixe

"conflito_explicito" apenas se o orçamento informado impede começar mesmo a versão pequena (ex.: exige licença paga e a pessoa não vai investir). Nos demais casos, "cabe_agora". Explique em 1 frase.`;

const texto = z.string().min(1);

export const textosDoPlanoSchema = z.object({
  encaixe: z.object({ classificacao: z.enum(["cabe_agora", "conflito_explicito"]), explicacao: texto }),
  resumo: z.object({ por_que_esse_plano: texto, versao_pequena: texto, objetivo_geral: texto }),
  publico: z.object({ quem_abordar: texto, quem_usa_e_quem_paga: texto, onde_encontrar: texto }),
  meta1: z.object({ pergunta: texto, suposicao: texto, perguntas_da_conversa: z.array(texto).min(3).max(6), convite: texto }),
  proposta: z.object({ o_que_oferecer: texto, o_que_informar: z.array(texto).min(2).max(7), mensagem_exemplo: texto }),
  piloto: z.object({ entrega: texto, como_testar: texto, o_que_observar: texto }),
  abordagem: z.object({ outras_formas: z.array(texto).min(1).max(5) }),
  duvidas_provaveis: z.array(texto).min(1).max(6),
});
export type TextosDoPlano = z.infer<typeof textosDoPlanoSchema> & TextosDoNegocio;

const str = { type: "string" } as const;
const lista = { type: "array", items: str } as const;
const obj = (properties: Record<string, unknown>) => ({
  type: "object",
  properties,
  required: Object.keys(properties),
  additionalProperties: false,
});

const JSON_SCHEMA = obj({
  encaixe: obj({ classificacao: { type: "string", enum: ["cabe_agora", "conflito_explicito"] }, explicacao: str }),
  resumo: obj({ por_que_esse_plano: str, versao_pequena: str, objetivo_geral: str }),
  publico: obj({ quem_abordar: str, quem_usa_e_quem_paga: str, onde_encontrar: str }),
  meta1: obj({ pergunta: str, suposicao: str, perguntas_da_conversa: lista, convite: str }),
  proposta: obj({ o_que_oferecer: str, o_que_informar: lista, mensagem_exemplo: str }),
  piloto: obj({ entrega: str, como_testar: str, o_que_observar: str }),
  abordagem: obj({ outras_formas: lista }),
  duvidas_provaveis: lista,
});

const ORCAMENTO_TEXTO: Record<string, string> = {
  SEM_INVESTIMENTO: "Não quer investir nada por enquanto.",
  ATE_300: "Até R$ 300 no total.",
  DE_300_A_1000: "Entre R$ 300 e R$ 1.000 no total.",
  ACIMA_DE_1000: "Acima de R$ 1.000 no total.",
};

export type NegocioParaPlano = {
  titulo: string;
  comoFunciona: string;
  porQueCombinaComVoce: string;
  primeiroServico: string;
  pontoDeAtencao: string;
};

export async function escreverTextosDoPlanoOpenAI(params: {
  negocio: NegocioParaPlano;
  orcamentoFaixa: string;
  diagnosticInput: string;
}): Promise<TextosDoPlano> {
  const { negocio } = params;
  const mensagem = [
    params.diagnosticInput,
    `NEGÓCIO ESCOLHIDO
Nome: ${negocio.titulo}
O que a empresa faz: ${negocio.comoFunciona}
Por que combina com a pessoa: ${negocio.porQueCombinaComVoce}
Primeiro serviço (a melhor forma de começar): ${negocio.primeiroServico}
Ponto de atenção: ${negocio.pontoDeAtencao}`,
    `CONDIÇÃO DA PESSOA
Orçamento: ${ORCAMENTO_TEXTO[params.orcamentoFaixa] ?? params.orcamentoFaixa}`,
  ].join("\n\n");

  // Uma segunda tentativa só quando a resposta veio mas não passou na validação.
  let ultimoErro: unknown;
  for (let tentativa = 1; tentativa <= 2; tentativa++) {
    const completion = await openai.chat.completions.create({
      model: OPENAI_GENERATION_MODEL,
      max_completion_tokens: 8000,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: mensagem },
      ],
      response_format: { type: "json_schema", json_schema: { name: "textos_do_plano", strict: true, schema: JSON_SCHEMA } },
    });
    await logAiUsage("generate-plano-metas", OPENAI_GENERATION_MODEL, completion.usage);

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      ultimoErro = new Error("Resposta da OpenAI (plano em metas) não contém texto.");
      continue;
    }
    try {
      return textosDoPlanoSchema.parse(JSON.parse(content));
    } catch (err) {
      ultimoErro = err;
    }
  }
  throw ultimoErro;
}
