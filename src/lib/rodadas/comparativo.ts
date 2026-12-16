// As informações curtas que permitem comparar os negócios lado a lado (tabela de "Encontrar meu
// negócio"). Do catálogo vêm da ficha; da criação livre, de uma classificação feita pela IA e
// guardada no negócio. Sem nota e sem ranking.
import { z } from "zod";
import { INVESTIMENTOS, lerFicha } from "@/lib/ideias/ficha";

export const comparativoSchema = z.object({
  horasMin: z.number().min(1).max(60),
  horasMax: z.number().min(1).max(60),
  investimento: z.enum(["SEM_INVESTIMENTO", "ATE_300", "DE_300_A_1000", "ACIMA_DE_1000"]),
  vender: z.enum(["baixa", "media", "alta"]),
  tecnica: z.enum(["baixa", "media", "alta"]),
  formato: z.enum(["remoto", "presencial", "hibrido"]),
});

export type DadosComparativos = z.infer<typeof comparativoSchema>;

export type Comparativo = {
  horas: string;
  investimento: string;
  vender: 1 | 2 | 3;
  tecnica: 1 | 2 | 3;
  onde: string;
  /** Como ganha dinheiro, em texto curto ("Por projeto e mensalidade"). null quando não há o dado. */
  ganha: string | null;
};

const INVESTIMENTO_CURTO: Record<(typeof INVESTIMENTOS)[number]["value"], string> = {
  SEM_INVESTIMENTO: "Nada",
  ATE_300: "Até R$300",
  DE_300_A_1000: "R$300 a 1.000",
  ACIMA_DE_1000: "Mais de R$1.000",
};
const NIVEL = { baixa: 1, media: 2, alta: 3 } as const;
const ONDE = { remoto: "Online", presencial: "Presencial", hibrido: "Presencial ou online" } as const;

const GANHO_CURTO: Record<string, string> = {
  projeto: "por projeto",
  mensalidade: "mensalidade",
  turmas: "cursos e turmas",
  produto: "venda de produto",
  comissao: "comissão",
  evento: "por evento",
};
// As ideias da criação livre trazem a classe comercial; ela vira a forma de ganhar mais próxima.
const GANHO_DA_CLASSE: Record<string, string> = {
  servico_projeto: "projeto",
  produto_digital: "produto",
  software_recorrente: "mensalidade",
  intermediacao: "comissao",
  operacao_recorrente: "mensalidade",
  conteudo: "produto",
};

export function textoDoGanho(valores: readonly string[] | null | undefined): string | null {
  const nomes = (valores ?? []).map((v) => GANHO_CURTO[v]).filter(Boolean);
  if (nomes.length === 0) return null;
  const texto = nomes.join(" e ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

function formatar(d: DadosComparativos, ganha: string | null): Comparativo {
  const min = Math.min(d.horasMin, d.horasMax);
  const max = Math.max(d.horasMin, d.horasMax);
  return {
    horas: min === max ? `${min} h` : `${min} a ${max} h`,
    investimento: INVESTIMENTO_CURTO[d.investimento],
    vender: NIVEL[d.vender],
    tecnica: NIVEL[d.tecnica],
    onde: ONDE[d.formato],
    ganha,
  };
}

export function comparativoDoNegocio(n: {
  comparativo?: unknown;
  mecanismoComercialClasse?: string | null;
  ideia?: { ficha: unknown } | null;
}): Comparativo | null {
  const ficha = n.ideia ? lerFicha(n.ideia.ficha) : null;
  if (ficha) {
    return formatar(
      {
        horasMin: ficha.horasSemanaInicio.minimo,
        horasMax: ficha.horasSemanaInicio.maximo,
        investimento: ficha.investimentoInicial,
        vender: ficha.exigeVender,
        tecnica: ficha.barreiraTecnica,
        formato: ficha.formatoEntrega,
      },
      textoDoGanho(ficha.comoGanha),
    );
  }
  const salvo = comparativoSchema.safeParse(n.comparativo);
  const classe = n.mecanismoComercialClasse ? GANHO_DA_CLASSE[n.mecanismoComercialClasse] : undefined;
  return salvo.success ? formatar(salvo.data, textoDoGanho(classe ? [classe] : null)) : null;
}
