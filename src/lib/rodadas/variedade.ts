// Confere a lista final que a IA escolheu. O pedido de variedade vai no prompt; aqui o código garante o
// mínimo: com 3 ou mais vagas, pelo menos 3 famílias de trabalho diferentes. Se a IA falhar, troca o item
// do grupo mais repetido por uma reserva (o que a IA deixou no segundo funil) e, na falta dela, pela ideia
// de mais pontos que traga uma família nova. O tipo de cliente não entra aqui: no catálogo quase tudo é
// "empresas", e forçar a troca empurraria ideias que combinam menos.
import type { CandidatoDoCatalogo } from "./candidatos";
import type { EscolhaDoCatalogo } from "@/lib/ai-engine/selecao-catalogo-openai";

export const MINIMO_DE_FAMILIAS = 3;

export type ResultadoDaVariedade = { escolhas: EscolhaDoCatalogo[]; trocas: { saiu: string; entrou: string }[] };

/**
 * `reservas`: ids que a IA considerou e deixou de fora, em ordem de preferência.
 * `restantes`: o resto das elegíveis, em ordem de pontos (a melhor primeiro).
 * `familiasMantidas`: famílias dos negócios que a pessoa já mantém; contam para a variedade, mas não são trocados.
 */
export function garantirVariedade(args: {
  escolhas: EscolhaDoCatalogo[];
  candidatos: CandidatoDoCatalogo[];
  reservas: string[];
  restantes: CandidatoDoCatalogo[];
  vagas: number;
  familiasMantidas?: string[];
}): ResultadoDaVariedade {
  const { candidatos, reservas, restantes, vagas } = args;
  const porId = new Map(candidatos.map((c) => [c.origemId, c]));
  let escolhas = [...args.escolhas];
  const trocas: ResultadoDaVariedade["trocas"] = [];
  if (vagas < 3) return { escolhas, trocas };

  const itens = () => escolhas.flatMap((e) => (porId.has(e.id) ? [porId.get(e.id)!] : []));
  const fixas = args.familiasMantidas ?? [];
  const distintas = (c: CandidatoDoCatalogo[]) => new Set([...c.map((x) => x.ficha.familia), ...fixas]).size;
  const exigidas = Math.min(MINIMO_DE_FAMILIAS, vagas + fixas.length);

  // No máximo uma troca por vaga, para nunca entrar em laço.
  for (let tentativa = 0; tentativa < vagas; tentativa++) {
    const atuais = itens();
    if (distintas(atuais) >= exigidas) break;

    const contagem = new Map<string, number>();
    for (const c of atuais) contagem.set(c.ficha.familia, (contagem.get(c.ficha.familia) ?? 0) + 1);
    const maisRepetida = [...contagem.entries()].sort((a, b) => b[1] - a[1])[0][0];
    // Sai o último (menos aderente) da família mais repetida; a melhor combinação fica.
    const alvo = [...escolhas].reverse().find((e) => !e.melhorCombinacao && porId.get(e.id)?.ficha.familia === maisRepetida);
    if (!alvo) break;

    const usados = new Set(escolhas.map((e) => e.id));
    const semAlvo = atuais.filter((c) => c.origemId !== alvo.id);
    const serve = (c: CandidatoDoCatalogo) => !usados.has(c.origemId) && distintas([...semAlvo, c]) > distintas(atuais);
    const daReserva = reservas.map((id) => porId.get(id)).find((c): c is CandidatoDoCatalogo => !!c && serve(c));
    const substituto = daReserva ?? restantes.find(serve);
    if (!substituto) break;

    escolhas = escolhas.map((e) =>
      e.id === alvo.id ? { id: substituto.origemId, melhorCombinacao: false, baseNoHistorico: "EXPLORATORIO" as const } : e,
    );
    trocas.push({ saiu: alvo.id, entrou: substituto.origemId });
  }
  return { escolhas, trocas };
}
