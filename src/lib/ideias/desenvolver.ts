// Monta uma ideia completa (no formato do repositório importado) a partir do que a IA escreveu. A IA
// escolhe textos, preços e quantidades hipotéticos; as CONTAS (receita, total, resultado) são do código.
// O resultado tem o mesmo formato dos dados originais, então "Regenerar" e "Reverter" funcionam como nas outras.
import { z } from "zod";
import { negocioOriginalSchema, type NegocioOriginal } from "./conteudo";

const texto = z.string().min(1);

export const ideiaDesenvolvidaSchema = z.object({
  descricao: texto,
  exemplo_pratico: texto,
  foco_lucratividade: texto,
  paragrafos: z.array(texto).min(1).max(3),
  oferta_inicial: texto,
  plano_inicial: texto,
  observacao_de_escopo: texto.nullable(),
  marcos: z.array(texto).length(3),
  estrutura_operacao: texto,
  horas_minimo: z.number().min(1).max(40),
  horas_maximo: z.number().min(1).max(60),
  premissas: texto,
  receitas: z
    .array(z.object({ descricao: texto, escopo: texto, quantidade_por_mes: z.number().positive(), preco_unitario_brl: z.number().positive() }))
    .min(1)
    .max(3),
  custos: z.array(z.object({ descricao: texto, valor_mensal_brl: z.number().min(0) })).min(2).max(5),
  remuneracao_proprietario_mensal_brl: z.number().positive(),
});

export type IdeiaDesenvolvida = z.infer<typeof ideiaDesenvolvidaSchema>;

export const ETAPAS_DOS_MARCOS = ["Primeiro ano", "Segundo e terceiro anos", "Quarto e quinto anos"] as const;

// Textos fixos da simulação, copiados de uma ideia já aprovada do banco.
export type NotasDaSimulacao = { nota_tributos: string; nota_interpretacao: string; destinacao_resultado_no_modelo: string };

export const NOTAS_PADRAO: NotasDaSimulacao = {
  nota_tributos:
    "Provisão orçamentária estimada, não uma alíquota legal nem um cálculo tributário. Enquadramento e encargos reais precisam ser apurados.",
  nota_interpretacao:
    "Números próprios de uma hipótese de operação; não são renda média observada, garantia ou probabilidade de sucesso.",
  destinacao_resultado_no_modelo: "Reserva e reinvestimento; eventual distribuição requer decisão e caixa próprios.",
};

const arred = (n: number) => Math.round(n * 100) / 100;

export function montarNegocioOriginal(args: {
  id: string;
  slug: string;
  categoria: string;
  ordem: number;
  nome: string;
  resumo: string;
  d: IdeiaDesenvolvida;
  notas?: NotasDaSimulacao;
}): NegocioOriginal {
  const { d } = args;
  const notas = args.notas ?? NOTAS_PADRAO;

  const receitas = d.receitas.map((r) => ({
    descricao: r.descricao,
    quantidade_no_periodo: r.quantidade_por_mes,
    periodicidade_origem: "mensal" as const,
    preco_unitario_brl: r.preco_unitario_brl,
    receita_mensal_equivalente_brl: arred(r.quantidade_por_mes * r.preco_unitario_brl),
    escopo: r.escopo,
  }));
  const faturamento = arred(receitas.reduce((s, r) => s + r.receita_mensal_equivalente_brl, 0));
  const custos = [
    ...d.custos.map((c) => ({ descricao: c.descricao, valor_mensal_brl: c.valor_mensal_brl })),
    { descricao: "Remuneração bruta do proprietário", valor_mensal_brl: d.remuneracao_proprietario_mensal_brl },
  ];
  const totalCustos = arred(custos.reduce((s, c) => s + c.valor_mensal_brl, 0));
  const resultado = arred(faturamento - totalCustos);

  return negocioOriginalSchema.parse({
    id: args.id,
    slug: args.slug,
    categoria_id: args.categoria,
    ordem_geral: args.ordem,
    nome: args.nome,
    resumo: args.resumo,
    o_que_empresa_faz: {
      descricao: d.descricao,
      exemplo_pratico: d.exemplo_pratico,
      foco_lucratividade_proposto: d.foco_lucratividade,
    },
    por_que_merece_atencao: { paragrafos: d.paragrafos },
    primeiro_servico_para_colocar_no_mercado: {
      oferta_inicial: d.oferta_inicial,
      plano_inicial: d.plano_inicial,
      observacao_de_escopo: d.observacao_de_escopo,
    },
    cenario_cinco_anos: {
      marcos_crescimento: d.marcos.map((descricao, i) => ({ etapa: ETAPAS_DOS_MARCOS[i], descricao })),
      estrutura_operacao: d.estrutura_operacao,
      dedicacao_proprietario_horas_semana: {
        minimo: Math.min(d.horas_minimo, d.horas_maximo),
        maximo: Math.max(d.horas_minimo, d.horas_maximo),
      },
      capacidade_e_premissas_operacionais: d.premissas,
      simulacao_financeira: {
        receitas,
        faturamento_bruto_mensal_brl: faturamento,
        custos_e_remuneracao: custos,
        total_custos_e_remuneracao_mensal_brl: totalCustos,
        remuneracao_proprietario_bruta_mensal_brl: d.remuneracao_proprietario_mensal_brl,
        resultado_empresa_apos_remuneracao_mensal_brl: resultado,
        destinacao_resultado_no_modelo: notas.destinacao_resultado_no_modelo,
        nota_tributos: notas.nota_tributos,
        nota_interpretacao: notas.nota_interpretacao,
      },
    },
    fontes_ids: [],
  });
}

// A simulação só serve se fechar: há faturamento e o resultado não é negativo.
export function simulacaoFecha(n: NegocioOriginal): boolean {
  const f = n.cenario_cinco_anos.simulacao_financeira;
  return f.faturamento_bruto_mensal_brl > 0 && f.resultado_empresa_apos_remuneracao_mensal_brl >= 0;
}
