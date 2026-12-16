// Traduz a resposta livre "disciplina e etapa" para os grupos de disciplina da ficha das ideias.
// Palavras-chave simples, sem IA: errar para menos só tira um ponto de afinidade, nunca elimina uma ideia.
import type { FichaIdeia } from "@/lib/ideias/ficha";

type Grupo = FichaIdeia["disciplinasQueAjudam"][number];

const PADROES: Record<Grupo, RegExp> = {
  linguagens: /\b(portugues|lingua|linguas|literatura|redacao|ingles|espanhol|frances|idioma|idiomas|letras|linguagens|leitura|producao de texto)\b/,
  exatas: /\b(matematica|fisica|calculo|geometria|algebra|estatistica|exatas|raciocinio logico)\b/,
  ciencias_natureza: /\b(biologia|quimica|ciencias|natureza|ambiental|meio ambiente)\b/,
  humanas: /\b(historia|geografia|filosofia|sociologia|humanas|ensino religioso|ciencias sociais)\b/,
  artes_corpo: /\b(arte|artes|musica|teatro|danca|educacao fisica|esporte|esportes)\b/,
  primeira_infancia: /\b(infantil|alfabetizacao|anos iniciais|pedagogia|creche|polivalente|pre escola)\b|\bfundamental i\b|\b[1-5]\s*(o|º)?\s*(ao|a)\s*5\s*(o|º)?\s*ano\b/,
  tecnica_tecnologia: /\b(informatica|tecnologia|programacao|robotica|computacao|tecnico|tecnica|profissionalizante)\b/,
};

const semAcento = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9º ]+/g, " ");

export function gruposDeDisciplina(resposta: unknown): Grupo[] {
  if (typeof resposta !== "string" || !resposta.trim()) return [];
  // "ciências humanas" é um grupo de humanas, não de ciências da natureza.
  const texto = semAcento(resposta).replace(/ciencias humanas/g, "humanas").replace(/educacao fisica/g, "esporte");
  return (Object.keys(PADROES) as Grupo[]).filter((g) => PADROES[g].test(texto));
}
