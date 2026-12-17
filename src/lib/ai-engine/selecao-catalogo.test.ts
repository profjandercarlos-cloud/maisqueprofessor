import { describe, expect, it } from "vitest";
import type { CandidatoDoCatalogo } from "@/lib/rodadas/candidatos";
import { CAMPOS_DO_FORMATO_2 } from "@/lib/ideias/ficha-exemplo";
import { linhaDoCandidato, tamanhosDosFunis, validarEscolhas, type EscolhaDoCatalogo } from "./selecao-catalogo-openai";

const cand = (id: string) => ({ origemId: id, ideiaId: `i-${id}`, nome: id } as unknown as CandidatoDoCatalogo);
const esc = (id: string, melhor = false): EscolhaDoCatalogo => ({
  id,
  melhorCombinacao: melhor,
  baseNoHistorico: "MODERADO",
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

describe("tamanhosDosFunis", () => {
  it("para cinco vagas, afunila 15, 10 e 5", () => {
    expect(tamanhosDosFunis(5, 90)).toEqual({ primeiro: 15, segundo: 10 });
  });
  it("para menos vagas, é proporcional; com pouco catálogo, nunca passa do que há", () => {
    expect(tamanhosDosFunis(2, 90)).toEqual({ primeiro: 6, segundo: 4 });
    expect(tamanhosDosFunis(5, 8)).toEqual({ primeiro: 8, segundo: 8 });
  });
});

describe("linhaDoCandidato", () => {
  it("traz nome, descrição e as etiquetas que respeitam as preferências da pessoa", () => {
    const c = {
      origemId: "neg_001",
      ideiaId: "i1",
      nome: "Escritório de teste",
      resumo: "Faz uma coisa útil.",
      remuneracaoEstimada: 4000,
      ficha: { ...CAMPOS_DO_FORMATO_2, familia: "pesquisa_dados", clienteTipico: "empresas", exigeAparecer: "baixa", horasSemanaInicio: { minimo: 6, maximo: 10 }, recorrencia: "avulsa" },
    } as unknown as CandidatoDoCatalogo;
    const l = linhaDoCandidato(c);
    expect(l).toContain("[neg_001] Escritório de teste — Faz uma coisa útil.");
    expect(l).toContain("receita: avulsa");
    expect(l).toContain("aparecer: baixa");
    expect(l).toContain("piloto: 6 h/sem");
  });
});
