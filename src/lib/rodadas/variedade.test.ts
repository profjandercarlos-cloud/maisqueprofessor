import { describe, expect, it } from "vitest";
import { CAMPOS_DO_FORMATO_2 } from "@/lib/ideias/ficha-exemplo";
import type { FichaIdeia } from "@/lib/ideias/ficha";
import type { EscolhaDoCatalogo } from "@/lib/ai-engine/selecao-catalogo-openai";
import type { CandidatoDoCatalogo } from "./candidatos";
import { garantirVariedade } from "./variedade";

const c = (id: string, familia: FichaIdeia["familia"]): CandidatoDoCatalogo =>
  ({ origemId: id, ideiaId: `i-${id}`, nome: id, ficha: { ...CAMPOS_DO_FORMATO_2, familia } }) as unknown as CandidatoDoCatalogo;
const e = (id: string, melhor = false): EscolhaDoCatalogo => ({ id, melhorCombinacao: melhor, baseNoHistorico: "MODERADO" });

describe("garantirVariedade", () => {
  const todos = [
    c("a", "pesquisa_dados"),
    c("b", "pesquisa_dados"),
    c("c", "pesquisa_dados"),
    c("d", "pesquisa_dados"),
    c("f", "ensino_formacao"),
    c("g", "eventos_comunidades"),
    c("h", "tecnologia_automacao"),
  ];

  it("não mexe quando a lista já tem pelo menos 3 famílias", () => {
    const r = garantirVariedade({ escolhas: [e("a", true), e("f"), e("g"), e("b"), e("h")], candidatos: todos, reservas: [], restantes: todos, vagas: 5 });
    expect(r.trocas).toEqual([]);
  });

  it("troca itens repetidos pela reserva da IA que traz família nova, mantendo a melhor combinação", () => {
    const r = garantirVariedade({
      escolhas: [e("a", true), e("b"), e("c"), e("d"), e("f")],
      candidatos: todos,
      reservas: ["g", "h"],
      restantes: todos,
      vagas: 5,
    });
    const ids = r.escolhas.map((x) => x.id);
    expect(ids[0]).toBe("a");
    expect(new Set(ids.map((id) => todos.find((t) => t.origemId === id)!.ficha.familia)).size).toBeGreaterThanOrEqual(3);
    expect(r.trocas.length).toBeGreaterThan(0);
    expect(r.escolhas.filter((x) => x.melhorCombinacao)).toHaveLength(1);
  });

  it("sem reserva, usa a próxima ideia de mais pontos que traga família nova", () => {
    const r = garantirVariedade({ escolhas: [e("a", true), e("b"), e("c")], candidatos: todos, reservas: [], restantes: todos, vagas: 3 });
    expect(new Set(r.escolhas.map((x) => todos.find((t) => t.origemId === x.id)!.ficha.familia)).size).toBeGreaterThanOrEqual(3);
  });

  it("conta as famílias dos negócios que a pessoa já mantém e não passa de uma troca por vaga", () => {
    const r = garantirVariedade({
      escolhas: [e("a", true), e("b")],
      candidatos: todos,
      reservas: [],
      restantes: todos,
      vagas: 3,
      familiasMantidas: ["ensino_formacao", "eventos_comunidades"],
    });
    expect(r.trocas).toEqual([]);
  });

  it("com menos de 3 vagas não exige variedade, e sem substituto possível deixa a lista como está", () => {
    expect(garantirVariedade({ escolhas: [e("a", true), e("b")], candidatos: todos, reservas: [], restantes: todos, vagas: 2 }).trocas).toEqual([]);
    const soMesma = [c("a", "pesquisa_dados"), c("b", "pesquisa_dados"), c("c", "pesquisa_dados")];
    const r = garantirVariedade({ escolhas: [e("a", true), e("b"), e("c")], candidatos: soMesma, reservas: [], restantes: soMesma, vagas: 3 });
    expect(r.escolhas.map((x) => x.id)).toEqual(["a", "b", "c"]);
  });
});
