import { describe, expect, it } from "vitest";
import { acoesDoPlano, type TextosDoNegocio } from "./estrutura";
import {
  ESCOLHAS,
  METAS,
  acoesDaMeta,
  estadoDaMeta,
  medalhasConquistadas,
  pendencias,
  proximoPasso,
  type AcaoDaMeta,
  type Trilha,
} from "./metas";

const textos: TextosDoNegocio = {
  publico: { quem_abordar: "confeiteiras", quem_usa_e_quem_paga: "a mesma pessoa", onde_encontrar: "no bairro" },
  meta1: { pergunta: "p", suposicao: "s", perguntas_da_conversa: ["a", "b", "c", "d"], convite: "c" },
  proposta: { o_que_oferecer: "o", o_que_informar: ["prazo"], mensagem_exemplo: "m" },
  piloto: { entrega: "e", como_testar: "t", o_que_observar: "o" },
  abordagem: { outras_formas: ["indicação"] },
  duvidas_provaveis: ["quanto tempo leva?"],
};

const geradas = acoesDoPlano(textos);
const plano = () => geradas.map((a, i) => ({ ...a, sequencia: i + 1, status: "A_FAZER" }) as AcaoDaMeta & (typeof geradas)[number]);
const vazia: Trilha = { caminhos: {}, prazos: {} };
const concluir = (acoes: AcaoDaMeta[], trilha: Trilha, meta: 1 | 2 | 3) => {
  for (const a of acoesDaMeta(acoes, trilha, meta)) a.status = "CONCLUIDA";
};

describe("estrutura do plano", () => {
  it("todo caminho oferecido tem ações e termina na avaliação", () => {
    const acoes = plano();
    for (const meta of METAS) {
      const caminhos = meta === 1 ? [undefined] : ESCOLHAS[meta].opcoes.map((o) => o.valor);
      for (const caminho of caminhos) {
        const trilha: Trilha = { caminhos: caminho ? { [meta]: caminho } : {}, prazos: {} };
        const daMeta = acoesDaMeta(acoes, trilha, meta);
        expect(daMeta.length, `meta ${meta} ${caminho ?? ""}`).toBeGreaterThanOrEqual(2);
        expect(daMeta.at(-1)?.sequencia).toBe(acoes.filter((a) => a.meta === meta).at(-1)?.sequencia);
      }
    }
  });

  it("o caminho de investigação não pede proposta", () => {
    const acoes = acoesDaMeta(plano(), { caminhos: { "2": "investigacao" }, prazos: {} }, 2);
    expect(acoes.flatMap((a) => a.campos.map((c) => c.id))).not.toContain("proposta");
  });

  it("não sugere preço nem valor em reais", () => {
    expect(JSON.stringify(geradas)).not.toContain("R$");
  });
});

describe("andamento das metas", () => {
  it("abre uma meta de cada vez e pede a escolha do caminho", () => {
    const acoes = plano();
    expect(estadoDaMeta(acoes, vazia, 2)).toBe("BLOQUEADA");
    concluir(acoes, vazia, 1);
    expect(estadoDaMeta(acoes, vazia, 2)).toBe("ESCOLHER");
    expect(proximoPasso(acoes, vazia)).toEqual({ tipo: "escolher", meta: 2 });
    expect(medalhasConquistadas(acoes, vazia)).toBe(1);
  });

  it("três metas concluídas dão três medalhas, contando só o caminho escolhido", () => {
    const acoes = plano();
    const trilha: Trilha = { caminhos: { "2": "investigacao", "3": "abordagem" }, prazos: {} };
    for (const meta of METAS) concluir(acoes, trilha, meta);
    expect(medalhasConquistadas(acoes, trilha)).toBe(3);
    expect(proximoPasso(acoes, trilha)).toEqual({ tipo: "fim" });
  });

  it("trocar o caminho reabre a meta", () => {
    const acoes = plano();
    const trilha: Trilha = { caminhos: { "2": "investigacao" }, prazos: {} };
    concluir(acoes, trilha, 1);
    concluir(acoes, trilha, 2);
    expect(estadoDaMeta(acoes, { caminhos: { "2": "proposta" }, prazos: {} }, 2)).toBe("ABERTA");
  });
});

describe("o que impede concluir uma ação", () => {
  const conversa = geradas.find((a) => a.nome === "Convidar e conversar")!;

  it("campo obrigatório vazio", () => {
    expect(pendencias(conversa.campos, {}).length).toBe(2);
  });

  it("resposta ainda pendente", () => {
    const r = { convites: "x", situacao: "Aguardando resposta, ainda dentro do prazo" };
    expect(pendencias(conversa.campos, r)).toHaveLength(1);
  });

  it("3 convites sem aceite fecham a ação mesmo sem conversa", () => {
    const r = { convites: "x", situacao: "3 convites sem aceite, 7 dias depois do último" };
    expect(pendencias(conversa.campos, r)).toEqual([]);
  });
});
