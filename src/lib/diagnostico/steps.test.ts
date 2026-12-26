import { describe, expect, it } from "vitest";
import {
  PRIMEIRA_PERGUNTA,
  ehPergunta,
  getNextSlug,
  getPrevSlug,
  getResumeSlug,
  getStepBySlug,
  getSteps,
  getTotalSteps,
} from "./steps";

describe("o questionário", () => {
  it("tem 22 perguntas, com slug e caminho únicos", () => {
    expect(getTotalSteps()).toBe(22);
    const todas = getSteps();
    const slugs = todas.map((s) => s.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    const caminhos = todas.map((s) => ("path" in s ? s.path.join(".") : ""));
    expect(new Set(caminhos).size).toBe(caminhos.length);
  });

  it("não pergunta mais a intenção nem o prazo da meta, e a primeira é a disciplina", () => {
    expect(getStepBySlug("intencao")).toBeUndefined();
    expect(getStepBySlug("prazo-meta-financeira")).toBeUndefined();
    expect(PRIMEIRA_PERGUNTA).toBe("disciplina-etapa");
    expect(ehPergunta("intencao")).toBe(false);
  });

  it("as 3 perguntas que vieram do refino estão no questionário, com os caminhos de antes", () => {
    for (const [slug, campo] of [
      ["publico-desejado", "publico"],
      ["entrega-preferida", "entrega"],
      ["prioridade-agora", "prioridade"],
    ] as const) {
      const st = getStepBySlug(slug);
      expect(ehPergunta(slug)).toBe(true);
      expect(st && "path" in st ? st.path : []).toEqual(["blocoRefino", campo]);
    }
    for (const slug of ["problemas-mobilizadores", "temas-de-interesse", "criacao-forma-construcao"]) {
      expect(getStepBySlug(slug)).toBeUndefined();
    }
  });

  it("a pergunta de preferências não traz mais as 4 linhas sem uso", () => {
    const st = getStepBySlug("preferencias-estruturais");
    const linhas = st && st.type === "matrix" ? st.rows.map((r) => r.value) : [];
    expect(linhas).toHaveLength(7);
    for (const fora of ["atendimentoConstante", "horariosRigidos", "trabalhoSozinho", "rotinaRepetitiva"]) {
      expect(linhas).not.toContain(fora);
    }
    // Vender é parte de qualquer negócio: não é mais uma preferência que a pessoa possa recusar.
    expect(linhas).not.toContain("vendas");
    expect(linhas).toContain("exposicaoPublica");
  });

  it("a pergunta de rota e as de carreira e exploração não existem mais", () => {
    for (const slug of ["rota-profissional", "carreira-ambientes", "carreira-tipo-destino", "carreira-ponto-entrada", "exploracao-equilibrio", "exploracao-primeiro-teste"]) {
      expect(getStepBySlug(slug)).toBeUndefined();
    }
  });

  it("as faixas de investimento são as mesmas do orçamento do plano", () => {
    const st = getStepBySlug("investimento-inicial");
    const valores = st && st.type === "single-select" ? st.options.map((o) => o.value) : [];
    expect(valores).toEqual(["SEM_INVESTIMENTO", "ATE_300", "DE_300_A_1000", "ACIMA_DE_1000"]);
  });
});

describe("navegação entre perguntas", () => {
  it("anda do início ao fim e termina em null", () => {
    let slug: string | null = getSteps()[0].slug;
    let passos = 1;
    while ((slug = getNextSlug(slug))) passos++;
    expect(passos).toBe(22);
  });

  it("não há pergunta anterior à primeira", () => {
    expect(getPrevSlug(PRIMEIRA_PERGUNTA)).toBeNull();
  });

  it("retoma na primeira pergunta sem resposta e conclui quando tudo foi respondido", () => {
    expect(getResumeSlug({})).toBe("disciplina-etapa");
    expect(getResumeSlug({ blocoPraticas: { disciplinaEtapa: "Matemática no ensino médio" } })).toBe("distancia-educacao");
  });
});
