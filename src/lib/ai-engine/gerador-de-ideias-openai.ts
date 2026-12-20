// Propõe ideias novas de negócio de serviço para o banco (só nome, resumo e o motivo). Quem decide se
// entram e se desenvolvem é o administrador. A IA não é confiável para evitar repetição: isso é feito no código.
import { z } from "zod";
import { openai, OPENAI_GENERATION_MODEL } from "./openai-client";
import { logAiUsage } from "./log-ai-usage";
import { CATEGORIAS_IDEIAS } from "@/lib/ideias/categorias";

const SYSTEM = `Você propõe ideias de negócios de SERVIÇO que um professor pode começar e fazer crescer, para ampliar um banco de ideias. O banco atende o maior número possível de professores, com perfis, horários, cidades e habilidades diferentes.

## O que é uma ideia
Uma empresa de serviço, com forma de empresa: o nome começa por um tipo de empresa e segue com o foco (3 a 8 palavras), como "Consultoria de organização de estudos", "Central de correção de provas e redações", "Escola de improvisação para equipes". Nunca o nome de uma tarefa ("Corrigir redações") nem de um documento.
- resumo: uma frase de 8 a 22 palavras dizendo o que a empresa faz e para quem.
- motivo: uma frase dizendo a lacuna do banco ou o tipo de professor que essa ideia atende.
- demanda: uma ou duas frases dizendo quem paga, qual problema o faz pagar agora e por que um professor teria boa chance de conseguir esse cliente.

## Demanda e chance de ganhar (critério principal de escolha)
- Antes de responder, pense em bem mais candidatas do que o pedido e fique com as de maior demanda e maior probabilidade de o professor ganhar dinheiro. Na dúvida entre duas, escolha sempre essa.
- Sinais de boa demanda: o cliente já paga por algo parecido hoje; o problema é frequente, urgente ou obrigatório; há muitos compradores possíveis; o serviço pode ser contratado de novo.
- Sinais de boa chance de ganho: o professor alcança o comprador pelos próprios contatos ou pela cidade; a primeira venda pode sair em poucas semanas; a experiência de professor pesa a favor; a concorrência não se resume a disputar o menor preço.
- Descarte ideias interessantes mas difíceis de vender, mesmo que preencham uma lacuna.
- Entregue a lista da maior para a menor demanda.
- Você não pesquisa o mercado: julgue pelo que sabe e não apresente a estimativa como fato comprovado.

## Regras
- SÓ serviços. Nada de produto físico, estoque, revenda, franquia ou loja.
- Nada que exija diploma ou registro profissional próprio (saúde, psicologia, direito, contabilidade, engenharia, arquitetura, aconselhamento de investimentos). Orientação e organização, sim; clínica, parecer e laudo, não.
- Nada de emprego, CLT ou cargo. É um negócio do professor.
- Precisa dar para testar com uma primeira entrega pequena, vendida a um comprador identificado, com pouco ou nenhum investimento.
- Não repita nem faça variação das ideias que já existem (a lista vem na mensagem). Ideias diferentes entre si: varie cliente, forma de ganhar e habilidade usada.
- Quando a mensagem trouxer LACUNAS do banco, priorize ideias que preencham essas lacunas: clientes que faltam (escolas, famílias), poucas horas por semana, entrada fácil para quem nunca teve negócio, capacidades e áreas pouco atendidas, formas de ganhar além de projeto.
- Não invente dados de mercado, preço, empresa ou lei.
- Português do Brasil simples, sem travessões.

Responda só com o JSON pedido.`;

const texto = z.string().min(3);
const respostaSchema = z.object({
  ideias: z.array(z.object({ nome: texto.max(110), resumo: texto.max(400), motivo: texto.max(300), demanda: texto.max(500), categoria: z.string() })),
});

export type IdeiaProposta = { nome: string; resumo: string; motivo: string; categoria: string };

export async function proporIdeiasOpenAI(args: {
  quantidade: number;
  /** Se informada, todas as ideias são desta área. */
  categoria: string | null;
  /** As áreas que já têm ideias no banco: as únicas em que a IA pode propor. */
  areasDisponiveis: string[];
  foco: string;
  existentes: string[];
  lacunas: string;
}): Promise<IdeiaProposta[]> {
  const emUso = CATEGORIAS_IDEIAS.filter((c) => args.areasDisponiveis.includes(c.id));
  const areas = args.categoria ? emUso.filter((c) => c.id === args.categoria) : emUso;
  if (areas.length === 0) throw new Error("Não há área disponível para propor ideias.");
  const ids = areas.map((c) => c.id);

  const partes = [
    `QUANTIDADE: ${args.quantidade} ideias novas.`,
    `ÁREA${areas.length === 1 ? "" : "S"} (use o id em "categoria"):\n${areas.map((c) => `- ${c.id}: ${c.nome}. ${c.descricao}`).join("\n")}`,
    args.foco.trim() ? `FOCO PEDIDO PELO ADMINISTRADOR (siga): ${args.foco.trim()}` : null,
    args.lacunas ? `LACUNAS DO BANCO (priorize):\n${args.lacunas}` : null,
    `IDEIAS QUE JÁ EXISTEM (não repita nem faça variação):\n${args.existentes.map((n) => `- ${n}`).join("\n")}`,
  ].filter((p): p is string => Boolean(p));

  const completion = await openai.chat.completions.create({
    model: OPENAI_GENERATION_MODEL,
    max_completion_tokens: 10000,
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: partes.join("\n\n") },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "ideias_propostas",
        strict: true,
        schema: {
          type: "object",
          properties: {
            ideias: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  nome: { type: "string" },
                  resumo: { type: "string" },
                  motivo: { type: "string" },
                  demanda: { type: "string" },
                  categoria: { type: "string", enum: areas.map((c) => c.id) },
                },
                required: ["nome", "resumo", "motivo", "demanda", "categoria"],
                additionalProperties: false,
              },
            },
          },
          required: ["ideias"],
          additionalProperties: false,
        },
      },
    },
  });
  await logAiUsage("propor-ideias-negocio", OPENAI_GENERATION_MODEL, completion.usage);

  const content = completion.choices[0]?.message?.content;
  if (!content) throw new Error("Resposta da OpenAI (ideias propostas) não contém texto.");
  return respostaSchema
    .parse(JSON.parse(content))
    .ideias.filter((i) => ids.includes(i.categoria))
    .map((i) => ({
      categoria: i.categoria,
      nome: i.nome.trim(),
      resumo: i.resumo.trim(),
      motivo: `${i.motivo.trim()} Demanda (estimativa da IA, sem pesquisa de mercado): ${i.demanda.trim()}`,
    }));
}
