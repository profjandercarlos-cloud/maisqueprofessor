import { describe, expect, it } from "vitest";
import type { CandidatoDoCatalogo } from "@/lib/rodadas/candidatos";
import { validarEscolhas, type EscolhaDoCatalogo } from "./selecao-catalogo-openai";

const cand = (id: string) => ({ origemId: id, ideiaId: `i-${id}`, nome: id } as unknown as CandidatoDoCatalogo);
const esc = (id: string, melhor = false): EscolhaDoCatalogo => ({
  id,
  melhorCombinacao: melhor,
  baseNoHistorico: "MODERADO",
  porQueCombina: "Você contou uma situação real em que organizou um evento escolar.",
  pontoDeAtencao: "Exige vender para empresas, o que você prefere evitar.",
  comoComecar: "Comece com um piloto pequeno para uma escola que você já conhece.",
});

describe("validarEscolhas", () => {
  const candidatos = [cand("a"), cand("b"), cand("c"), cand("d")];

  it("descarta ids que a IA inventou ou que não estavam no catálogo oferecido", () => {
    const r = validarEscolhas([esc("a"), esc("fantasma"), esc("b")], candidatos, 3);
    expect(r.map((e) => e.id)).toEqual(["a", "b"]);
  });

  it("descarta repetidos e respeita a quantidade pedida", () => {
    const r = validarEscolhas([esc("a"), esc("a"), esc("b"), esc("c"), esc("d")], candidatos, 3);
    expect(r.map((e) => e.id)).toEqual(["a", "b", "c"]);
  });

  it("deixa exatamente uma melhor combinação", () => {
    expect(validarEscolhas([esc("a"), esc("b", true), esc("c", true)], candidatos, 3).map((e) => e.melhorCombinacao)).toEqual([false, true, false]);
    expect(validarEscolhas([esc("a"), esc("b")], candidatos, 3).map((e) => e.melhorCombinacao)).toEqual([true, false]);
  });
});
