// Desenvolve uma ideia proposta (só nome e resumo) até o formato completo do banco: o que a empresa faz, por que
// merece atenção, primeiro serviço e cenário de cinco anos com uma simulação HIPOTÉTICA. Sem fontes de mercado:
// quem aprova é o administrador, que vê o aviso na ficha da ideia.
import { openai, OPENAI_GENERATION_MODEL } from "./openai-client";
import { logAiUsage } from "./log-ai-usage";
import { ideiaDesenvolvidaSchema, type IdeiaDesenvolvida } from "@/lib/ideias/desenvolver";

const SYSTEM = `Você desenvolve uma "ideia de negócio para professores": uma empresa de serviços que um professor pode começar com uma primeira entrega pequena e fazer crescer em cinco anos. Quem lê é um professor de escola, sem formação em negócios, que decide se tenta.

## Estilo
Claro, concreto, direto. Fale da empresa em terceira pessoa ("a escola", "a consultoria") e do professor como "o professor". Frases curtas, sem jargão, sem travessões. Português do Brasil.

## Regras
- Use apenas o nome e o resumo da ideia como ponto de partida. Não invente empresa, lei, estudo, estatística ou resultado real. O exemplo prático é uma situação ILUSTRATIVA, nunca apresentada como caso real.
- Só serviço. Nada que exija diploma ou registro profissional próprio (saúde, direito, contabilidade, engenharia, aconselhamento de investimentos).
- Nunca prometa renda, clientes ou sucesso. O cenário de cinco anos é uma hipótese de planejamento.
- O primeiro serviço é pequeno, vendável a UM comprador identificado, com escopo definido e pouco ou nenhum investimento, e o professor consegue preparar sozinho.
- No primeiro serviço (oferta_inicial, plano_inicial e observacao_de_escopo), NUNCA informe preço, custo, faixa de valor ou quanto cobrar, nem como hipótese: quem define o preço é o professor. Os preços hipotéticos ficam só na parte de números.

## Números (hipóteses)
Você escolhe quantidades e preços HIPOTÉTICOS e CONSERVADORES para o cenário de cinco anos de uma operação consolidada, em reais (BRL), valores mensais. As contas (totais e resultado) são feitas depois pelo sistema: não calcule nada.
- receitas: de 1 a 3 linhas (o que a empresa vende), com a quantidade vendida POR MÊS e o preço unitário. Preços compatíveis com o que um pequeno serviço brasileiro cobraria; na dúvida, mais baixos.
- custos: de 2 a 4 linhas de custo mensal (equipe contratada, ferramentas, administração, tributos e encargos). NÃO inclua a remuneração do dono aqui.
- remuneração do proprietário: valor mensal bruto, razoável para a operação.
- O faturamento precisa cobrir os custos e a remuneração, deixando um resultado pequeno e positivo.
- horas semanais do dono no cenário de cinco anos: um mínimo e um máximo, coerentes com a estrutura.
- Declare nas premissas, em linguagem simples, a capacidade que sustenta os números (ex.: quantas entregas por mês são possíveis e com quem).

## Campos de texto
- descricao: o que a empresa entrega e para quem. exemplo_pratico: situação ilustrativa concreta. foco_lucratividade: onde está a eficiência do negócio (hipótese).
- paragrafos: de 1 a 3, por que merece atenção e o que o professor aproveita ou precisa desenvolver.
- oferta_inicial: a primeira entrega pequena e vendável. plano_inicial: como o professor prepara e entrega. observacao_de_escopo: um limite ou cuidado, ou null.
- marcos: exatamente 3 textos, para "Primeiro ano", "Segundo e terceiro anos" e "Quarto e quinto anos".
- estrutura_operacao: como a operação fica organizada (equipe, papel do professor).

Responda só com o JSON pedido.`;

const str = { type: "string" } as const;
const JSON_SCHEMA = {
  type: "object",
  properties: {
    descricao: str,
    exemplo_pratico: str,
    foco_lucratividade: str,
    paragrafos: { type: "array", items: str },
    oferta_inicial: str,
    plano_inicial: str,
    observacao_de_escopo: { type: ["string", "null"] },
    marcos: { type: "array", items: str },
    estrutura_operacao: str,
    horas_minimo: { type: "number" },
    horas_maximo: { type: "number" },
    premissas: str,
    receitas: {
      type: "array",
      items: {
        type: "object",
        properties: { descricao: str, escopo: str, quantidade_por_mes: { type: "number" }, preco_unitario_brl: { type: "number" } },
        required: ["descricao", "escopo", "quantidade_por_mes", "preco_unitario_brl"],
        additionalProperties: false,
      },
    },
    custos: {
      type: "array",
      items: {
        type: "object",
        properties: { descricao: str, valor_mensal_brl: { type: "number" } },
        required: ["descricao", "valor_mensal_brl"],
        additionalProperties: false,
      },
    },
    remuneracao_proprietario_mensal_brl: { type: "number" },
  },
  required: [
    "descricao", "exemplo_pratico", "foco_lucratividade", "paragrafos", "oferta_inicial", "plano_inicial", "observacao_de_escopo",
    "marcos", "estrutura_operacao", "horas_minimo", "horas_maximo", "premissas", "receitas", "custos", "remuneracao_proprietario_mensal_brl",
  ],
  additionalProperties: false,
} as const;

export async function desenvolverIdeiaOpenAI(args: {
  nome: string;
  resumo: string;
  area: { nome: string; descricao: string };
  motivo?: string;
  /** Uma ideia já aprovada da mesma área, só para calibrar o estilo e a ordem de grandeza (sem fontes). */
  exemplo?: unknown;
  /** Quando uma tentativa anterior não fechou as contas. */
  avisoDaTentativaAnterior?: string;
}): Promise<IdeiaDesenvolvida> {
  const partes = [
    `IDEIA\nNome: ${args.nome}\nResumo: ${args.resumo}${args.motivo ? `\nPor que entra no banco: ${args.motivo}` : ""}`,
    `ÁREA: ${args.area.nome}. ${args.area.descricao}`,
    args.exemplo ? `EXEMPLO DE OUTRA IDEIA JÁ APROVADA (só para calibrar estilo e ordem de grandeza; não copie)\n${JSON.stringify(args.exemplo, null, 1)}` : null,
    args.avisoDaTentativaAnterior ? `ATENÇÃO: ${args.avisoDaTentativaAnterior}` : null,
  ].filter((p): p is string => Boolean(p));

  const completion = await openai.chat.completions.create({
    model: OPENAI_GENERATION_MODEL,
    max_completion_tokens: 7000,
    messages: [
      { role: "system", content: SYSTEM },
      { role: "user", content: partes.join("\n\n") },
    ],
    response_format: { type: "json_schema", json_schema: { name: "ideia_desenvolvida", strict: true, schema: JSON_SCHEMA } },
  });
  await logAiUsage("desenvolver-ideia-negocio", OPENAI_GENERATION_MODEL, completion.usage);

  const content = completion.choices[0]?.message?.content;
  if (!content) throw new Error("Resposta da OpenAI (ideia desenvolvida) não contém texto.");
  return ideiaDesenvolvidaSchema.parse(JSON.parse(content));
}
