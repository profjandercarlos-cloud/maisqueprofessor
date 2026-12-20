// Resumo, em texto, de quem o banco de ideias atende e quem não atende. Vai para a IA que propõe ideias
// novas, para ela priorizar as lacunas. Função pura sobre as fichas das ideias aprovadas.
import type { FichaIdeia } from "./ficha";

const conta = (valores: string[]) => {
  const m = new Map<string, number>();
  for (const v of valores) m.set(v, (m.get(v) ?? 0) + 1);
  return m;
};
const fmt = (m: Map<string, number>) =>
  [...m.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}: ${n}`).join("; ");

// Quantas aprovadas há em cada área em uso, da mais vazia para a mais cheia: a IA puxa para as fracas.
export function resumoPorArea(ideias: { categoria: string; status: string }[], areas: { id: string; nome: string }[]): string {
  const linhas = areas
    .map((a) => ({ ...a, n: ideias.filter((i) => i.categoria === a.id && i.status === "APROVADO").length }))
    .sort((a, b) => a.n - b.n)
    .map((a) => `${a.id} ${a.nome}: ${a.n}`);
  return `Ideias aprovadas por área (priorize as que têm menos): ${linhas.join("; ")}.`;
}

export function resumoDaCobertura(fichas: FichaIdeia[]): string {
  const total = fichas.length;
  if (total === 0) return "O banco ainda não tem ideias aprovadas com ficha.";
  const raras = (valores: string[], todos: readonly string[]) => {
    const m = conta(valores);
    return todos.filter((v) => (m.get(v) ?? 0) < Math.max(3, total * 0.1)).map((v) => `${v} (${m.get(v) ?? 0})`);
  };
  const capacidades = ["investigar", "organizar", "explicar", "escrever", "pesquisar", "orientar", "vinculos", "resolver", "planejar", "liderar", "improvisar", "numeros", "tecnologia", "criar_visual", "negociar"];
  const areas = ["negocios", "tecnologia", "dados", "gestao", "processos", "marketing", "escrita", "design", "financas", "relacoes_humanas", "inclusao", "cultura", "ciencias_qualidade"];
  return [
    `Ideias aprovadas com ficha: ${total}.`,
    `Cliente típico: ${fmt(conta(fichas.map((f) => f.clienteTipico)))}.`,
    `Dificuldade para iniciante: ${fmt(conta(fichas.map((f) => f.dificuldadeParaIniciante)))}.`,
    `Como ganha dinheiro (forma principal): ${fmt(conta(fichas.map((f) => f.comoGanha?.[0] ?? "sem dado")))}.`,
    `Ideias que começam com 6 horas por semana ou menos: ${fichas.filter((f) => f.horasSemanaInicio.minimo <= 6).length}.`,
    `Capacidades pouco atendidas: ${raras(fichas.flatMap((f) => f.capacidades), capacidades).join(", ") || "nenhuma"}.`,
    `Áreas para aprender pouco atendidas: ${raras(fichas.flatMap((f) => f.areasParaAprender), areas).join(", ") || "nenhuma"}.`,
  ].join("\n");
}
