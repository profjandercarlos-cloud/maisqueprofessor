// Estados de uma ação do plano (cores e rótulos) e as orientações dela.
import { z } from "zod";

export type StatusAcao = "A_FAZER" | "EM_ANDAMENTO" | "CONCLUIDA";

// Cores dos três estados. Cinza = ainda não começou (neutro, nunca vermelho: não
// começar não é erro), âmbar = em andamento, verde = concluída. Valores fixos e
// legíveis nos temas claro e escuro.
export const STATUS_ACAO_META: Record<StatusAcao, { rotulo: string; cor: string; corFundo: string }> = {
  A_FAZER: { rotulo: "A fazer", cor: "#7b8794", corFundo: "rgba(123,135,148,0.16)" },
  EM_ANDAMENTO: { rotulo: "Em andamento", cor: "#d9930d", corFundo: "rgba(217,147,13,0.18)" },
  CONCLUIDA: { rotulo: "Concluída", cor: "#2f9e6e", corFundo: "rgba(47,158,110,0.18)" },
};

// Orientações de cada ação (coluna Json PlanAcao.orientacoes).
export const orientacoesSchema = z.object({ como: z.array(z.string()), descobre: z.string(), aula: z.string() });
export type OrientacoesDaAcao = z.infer<typeof orientacoesSchema>;

export function lerOrientacoes(valor: unknown): OrientacoesDaAcao | null {
  const r = orientacoesSchema.safeParse(valor);
  return r.success ? r.data : null;
}
