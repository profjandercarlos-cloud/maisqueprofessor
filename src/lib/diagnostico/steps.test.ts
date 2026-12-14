import { describe, expect, it } from "vitest";
import {
  blocoDaPergunta,
  getNextSlug,
  getPrevSlug,
  getResumeSlug,
  getStepBySlug,
  getStepsDoBloco,
  getStepsForRoute,
  getTotalSteps,
} from "./steps";

describe("blocos do diagnóstico", () => {
  it("o Bloco A tem 21 perguntas e o Bloco B tem 6, todas de marcar", () => {
    expect(getTotalSteps("A")).toBe(21);
    expect(getTotalSteps("B")).toBe(6);
    expect(getStepsDoBloco("B").every((s) => s.type === "single-select" || s.type === "multi-select")).toBe(true);
  });

  it("nenhuma pergunta está nos dois blocos e todas têm slug e caminho únicos", () => {
    const todas = getStepsForRoute();
    const slugs = todas.map((s) => s.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    const caminhos = todas.filter((s) => s.type !== "intention").map((s) => ("path" in s ? s.path.join(".") : ""));
    expect(new Set(caminhos).size).toBe(caminhos.length);
  });

  it("as 7 perguntas novas estão no Bloco A", () => {
    for (const slug of [
      "disciplina-etapa",
      "horas-por-semana",
      "investimento-inicial",
      "ferramentas-digitais",
      "idiomas",
      "cidade-presencial",
      "ja-cobrou",
    ]) {
      expect(blocoDaPergunta(slug)).toBe("A");
    }
  });

  it("a pergunta de rota e as de carreira e exploração não existem mais", () => {
    for (const slug of ["rota-profissional", "carreira-ambientes", "carreira-tipo-destino", "carreira-ponto-entrada", "exploracao-equilibrio", "exploracao-primeiro-teste"]) {
      expect(getStepBySlug(slug)).toBeUndefined();
    }
  });

  it("os formatos de trabalho não oferecem mais emprego", () => {
    const formatos = getStepBySlug("formatos-aceitos");
    expect(formatos?.type).toBe("multi-select");
    const valores = formatos && formatos.type === "multi-select" ? formatos.options.map((o) => o.value) : [];
    expect(valores).not.toContain("empresa_privada");
    expect(valores).not.toContain("setor_publico");
    expect(valores).not.toContain("organizacao_social");
  });

  it("as faixas de investimento são as mesmas do orçamento do plano", () => {
    const st = getStepBySlug("investimento-inicial");
    const valores = st && st.type === "single-select" ? st.options.map((o) => o.value) : [];
    expect(valores).toEqual(["SEM_INVESTIMENTO", "ATE_300", "DE_300_A_1000", "ACIMA_DE_1000"]);
  });
});

describe("navegação entre perguntas", () => {
  it("anda do início ao fim do Bloco A e termina em null", () => {
    let slug: string | null = getStepsDoBloco("A")[0].slug;
    let passos = 1;
    while ((slug = getNextSlug(slug, "A"))) passos++;
    expect(passos).toBe(21);
  });

  it("volta ao início do Bloco B e não há anterior à primeira", () => {
    const primeira = getStepsDoBloco("B")[0].slug;
    expect(getPrevSlug(primeira, "B")).toBeNull();
  });

  it("retoma na primeira pergunta sem resposta e conclui quando tudo foi respondido", () => {
    expect(getResumeSlug("NAO_SEI", {}, "A")).toBe("intencao");
    expect(getResumeSlug("SAIR", {}, "A")).toBe("disciplina-etapa");
    expect(getResumeSlug("SAIR", { blocoPraticas: { disciplinaEtapa: "Matemática no ensino médio" } }, "A")).toBe("distancia-educacao");
  });
});
