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
};

const INVESTIMENTO_CURTO: Record<(typeof INVESTIMENTOS)[number]["value"], string> = {
  SEM_INVESTIMENTO: "Nada",
  ATE_300: "Até R$300",
  DE_300_A_1000: "R$300 a 1.000",
  ACIMA_DE_1000: "Mais de R$1.000",
};
const NIVEL = { baixa: 1, media: 2, alta: 3 } as const;
const ONDE = { remoto: "Online", presencial: "Presencial", hibrido: "Presencial ou online" } as const;

function formatar(d: DadosComparativos): Comparativo {
  const min = Math.min(d.horasMin, d.horasMax);
  const max = Math.max(d.horasMin, d.horasMax);
  return {
    horas: min === max ? `${min} h` : `${min} a ${max} h`,
    investimento: INVESTIMENTO_CURTO[d.investimento],
    vender: NIVEL[d.vender],
    tecnica: NIVEL[d.tecnica],
    onde: ONDE[d.formato],
  };
}

export function comparativoDoNegocio(n: { comparativo?: unknown; ideia?: { ficha: unknown } | null }): Comparativo | null {
  const ficha = n.ideia ? lerFicha(n.ideia.ficha) : null;
  if (ficha) {
    return formatar({
      horasMin: ficha.horasSemanaInicio.minimo,
      horasMax: ficha.horasSemanaInicio.maximo,
      investimento: ficha.investimentoInicial,
      vender: ficha.exigeVender,
      tecnica: ficha.barreiraTecnica,
      formato: ficha.formatoEntrega,
    });
  }
  const salvo = comparativoSchema.safeParse(n.comparativo);
  return salvo.success ? formatar(salvo.data) : null;
}
