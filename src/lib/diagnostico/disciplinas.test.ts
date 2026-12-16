import { describe, expect, it } from "vitest";
import { gruposDeDisciplina } from "./disciplinas";

describe("gruposDeDisciplina", () => {
  it("reconhece disciplinas comuns, com ou sem acento", () => {
    expect(gruposDeDisciplina("Matemática no ensino médio")).toEqual(["exatas"]);
    expect(gruposDeDisciplina("lingua portuguesa e redacao")).toEqual(["linguagens"]);
    expect(gruposDeDisciplina("Alfabetização no fundamental I")).toEqual(["primeira_infancia"]);
    expect(gruposDeDisciplina("Educação Física")).toEqual(["artes_corpo"]);
  });

  it("separa ciências da natureza de ciências humanas", () => {
    expect(gruposDeDisciplina("Biologia e Química")).toEqual(["ciencias_natureza"]);
    expect(gruposDeDisciplina("Ciências humanas, história")).toEqual(["humanas"]);
  });

  it("junta mais de um grupo e não confunde fundamental II com fundamental I", () => {
    expect(gruposDeDisciplina("Inglês e informática")).toEqual(["linguagens", "tecnica_tecnologia"]);
    expect(gruposDeDisciplina("Geografia no fundamental II")).toEqual(["humanas"]);
  });

  it("resposta vazia ou sem relação não indica nenhum grupo", () => {
    expect(gruposDeDisciplina("")).toEqual([]);
    expect(gruposDeDisciplina("Coordenação pedagógica")).toEqual([]);
    expect(gruposDeDisciplina(undefined)).toEqual([]);
  });
});
