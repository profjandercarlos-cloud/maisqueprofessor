import { describe, expect, it } from "vitest";
import { emReais, numerosDoCartao } from "./numeros-do-cartao";

describe("emReais", () => {
  it("mostra milhares de forma curta", () => {
    expect(emReais(54000)).toBe("R$ 54 mil");
    expect(emReais(8500)).toBe("R$ 8,5 mil");
    expect(emReais(900)).toBe("R$ 900");
  });
});

describe("numerosDoCartao", () => {
  it("sem ficha ou conteúdo válidos, não inventa números", () => {
    expect(numerosDoCartao(null)).toBeNull();
    expect(numerosDoCartao({ ficha: {}, conteudo: {} })).toBeNull();
  });
});
