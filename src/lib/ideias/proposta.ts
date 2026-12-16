// Regras puras das ideias propostas: nome para comparar, repetição e identificadores.
// A IA propõe; aqui o código recusa o que já existe (a IA não é confiável para isso).

export function normalizarNome(nome: string): string {
  return nome
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function slugDoNome(nome: string): string {
  return normalizarNome(nome).replace(/\s+/g, "-").slice(0, 80);
}

const IRRELEVANTES = new Set(["de", "da", "do", "das", "dos", "para", "e", "em", "a", "o", "as", "os", "com", "por"]);

function palavras(nome: string): Set<string> {
  return new Set(normalizarNome(nome).split(" ").filter((w) => w.length > 2 && !IRRELEVANTES.has(w)));
}

// Parecidas demais: mesmo nome, ou quase as mesmas palavras (ex.: troca só de ordem ou de um termo).
export function ehRepetida(nome: string, existentes: string[], limite = 0.8): boolean {
  const a = palavras(nome);
  if (a.size === 0) return true;
  for (const outro of existentes) {
    if (normalizarNome(outro) === normalizarNome(nome)) return true;
    const b = palavras(outro);
    if (b.size === 0) continue;
    const comuns = [...a].filter((w) => b.has(w)).length;
    if (comuns / Math.min(a.size, b.size) >= limite && comuns / Math.max(a.size, b.size) >= 0.7) return true;
  }
  return false;
}

// Tira as repetidas de uma lista proposta (contra o banco e entre si), mantendo a ordem.
export function semRepetidas<T extends { nome: string }>(propostas: T[], existentes: string[]): T[] {
  const aceitas: T[] = [];
  for (const p of propostas) {
    if (!ehRepetida(p.nome, [...existentes, ...aceitas.map((x) => x.nome)])) aceitas.push(p);
  }
  return aceitas;
}

// "neg_106": mesmo formato das ideias importadas, a partir da maior ordem existente.
export function origemIdDaOrdem(ordem: number): string {
  return `neg_${String(ordem).padStart(3, "0")}`;
}

export function slugUnico(slug: string, usados: Set<string>): string {
  let candidato = slug || "ideia";
  let n = 2;
  while (usados.has(candidato)) candidato = `${slug}-${n++}`;
  usados.add(candidato);
  return candidato;
}
