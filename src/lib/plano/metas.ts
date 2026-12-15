// Regras puras do plano em três metas: caminhos, o que falta registrar, qual é o próximo passo e
// quantas medalhas a pessoa tem. Sem banco e sem IA.
import { z } from "zod";
import type { StatusAcao } from "./acoes";

export const METAS = [1, 2, 3] as const;
export type Meta = (typeof METAS)[number];
export type Caminho = "proposta" | "investigacao" | "piloto" | "esclarecimento" | "revisao" | "abordagem";

export const NOMES_DAS_METAS: Record<Meta, string> = {
  1: "Realizar e avaliar a primeira tentativa",
  2: "Usar o que aprendeu numa nova tentativa",
  3: "Aprofundar conforme o que aconteceu",
};

export const MEDALHAS_DAS_METAS: Record<Meta, string> = {
  1: "Primeira tentativa avaliada",
  2: "Ajuste testado",
  3: "Experiência aprofundada",
};

export const DIAS_DE_PRAZO: Record<Meta, number> = { 1: 14, 2: 14, 3: 21 };

// A pergunta feita no começo das metas 2 e 3. O plano já traz as ações de todos os caminhos.
export const ESCOLHAS: Record<2 | 3, { pergunta: string; opcoes: { valor: Caminho; rotulo: string }[] }> = {
  2: {
    pergunta: "O que aconteceu na sua primeira tentativa?",
    opcoes: [
      { valor: "proposta", rotulo: "Descobri uma dificuldade que posso atender" },
      { valor: "investigacao", rotulo: "Ainda não descobri a dificuldade (não houve conversa, ou a pessoa não relatou)" },
    ],
  },
  3: {
    pergunta: "Como terminou a sua segunda tentativa?",
    opcoes: [
      { valor: "piloto", rotulo: "Houve acordo para uma entrega" },
      { valor: "esclarecimento", rotulo: "A pessoa pediu mais informação" },
      { valor: "revisao", rotulo: "A pessoa recusou" },
      { valor: "abordagem", rotulo: "Não houve resposta" },
      { valor: "proposta", rotulo: "Só agora descobri a dificuldade: vou apresentar uma proposta" },
      { valor: "investigacao", rotulo: "Ainda não descobri a dificuldade" },
    ],
  },
};

export const campoSchema = z.object({
  id: z.string(),
  rotulo: z.string(),
  tipo: z.enum(["texto", "longo", "data", "opcao"]),
  ajuda: z.string().optional(),
  inicial: z.string().optional(),
  opcional: z.boolean().optional(),
  // `impede`: escolher esta opção não deixa concluir a ação, e o texto diz por quê.
  opcoes: z.array(z.object({ rotulo: z.string(), impede: z.string().optional() })).optional(),
});
export type Campo = z.infer<typeof campoSchema>;
export type Registros = Record<string, string>;

export function lerCampos(valor: unknown): Campo[] {
  const r = z.array(campoSchema).safeParse(valor);
  return r.success ? r.data : [];
}

export function lerRegistros(valor: unknown): Registros {
  const r = z.record(z.string(), z.string()).safeParse(valor);
  return r.success ? r.data : {};
}

// O que impede concluir a ação: campos obrigatórios vazios e respostas que ainda não fecham nada.
export function pendencias(campos: Campo[], registros: Registros): string[] {
  const faltam: string[] = [];
  for (const c of campos) {
    const valor = (registros[c.id] ?? "").trim();
    if (!valor) {
      if (!c.opcional) faltam.push(`Falta preencher: ${c.rotulo}`);
      continue;
    }
    const impede = c.opcoes?.find((o) => o.rotulo === valor)?.impede;
    if (impede) faltam.push(impede);
  }
  return faltam;
}

export const trilhaSchema = z.object({
  caminhos: z.record(z.string(), z.string()).default({}),
  prazos: z.record(z.string(), z.string()).default({}),
});
export type Trilha = z.infer<typeof trilhaSchema>;

export function lerTrilha(valor: unknown): Trilha {
  const r = trilhaSchema.safeParse(valor ?? {});
  return r.success ? r.data : { caminhos: {}, prazos: {} };
}

export type AcaoDaMeta = { sequencia: number; meta: number | null; caminho: string | null; status: StatusAcao };

// As ações que valem numa meta: as comuns e as do caminho escolhido.
export function acoesDaMeta<T extends AcaoDaMeta>(acoes: T[], trilha: Trilha, meta: Meta): T[] {
  return acoes
    .filter((a) => a.meta === meta && (a.caminho === null || a.caminho === trilha.caminhos[String(meta)]))
    .sort((a, b) => a.sequencia - b.sequencia);
}

export function faltaEscolher(trilha: Trilha, meta: Meta): boolean {
  return meta !== 1 && !trilha.caminhos[String(meta)];
}

export type EstadoDaMeta = "BLOQUEADA" | "ESCOLHER" | "ABERTA" | "CONCLUIDA";

export function estadoDaMeta(acoes: AcaoDaMeta[], trilha: Trilha, meta: Meta): EstadoDaMeta {
  if (meta !== 1 && estadoDaMeta(acoes, trilha, (meta - 1) as Meta) !== "CONCLUIDA") return "BLOQUEADA";
  if (faltaEscolher(trilha, meta)) return "ESCOLHER";
  const daMeta = acoesDaMeta(acoes, trilha, meta);
  return daMeta.length > 0 && daMeta.every((a) => a.status === "CONCLUIDA") ? "CONCLUIDA" : "ABERTA";
}

export function medalhasConquistadas(acoes: AcaoDaMeta[], trilha: Trilha): number {
  return METAS.filter((m) => estadoDaMeta(acoes, trilha, m) === "CONCLUIDA").length;
}

export type ProximoPasso<T> = { tipo: "escolher"; meta: Meta } | { tipo: "acao"; meta: Meta; acao: T } | { tipo: "fim" };

export function proximoPasso<T extends AcaoDaMeta>(acoes: T[], trilha: Trilha): ProximoPasso<T> {
  for (const meta of METAS) {
    const estado = estadoDaMeta(acoes, trilha, meta);
    if (estado === "ESCOLHER") return { tipo: "escolher", meta };
    if (estado === "ABERTA") {
      const acao = acoesDaMeta(acoes, trilha, meta).find((a) => a.status !== "CONCLUIDA");
      if (acao) return { tipo: "acao", meta, acao };
    }
  }
  return { tipo: "fim" };
}
