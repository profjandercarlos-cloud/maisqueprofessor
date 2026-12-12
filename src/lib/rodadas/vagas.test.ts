import { describe, expect, it } from "vitest";
import {
  codificarMotivos,
  deveReabrir,
  lerMotivos,
  guardados,
  sobrasParaFechar,
  melhoresParaReabrir,
  motivosParaProximaRodada,
  podeDispensar,
  podeGuardar,
  podeTrocarPor,
  proximaRodada,
  vagasLivres,
  vagasOcupadas,
  type NegocioDoFluxo,
  type RodadaDoFluxo,
} from "./vagas";

const n = (id: string, status: NegocioDoFluxo["status"], extra: Partial<NegocioDoFluxo> = {}): NegocioDoFluxo => ({
  id,
  status,
  temPlano: false,
  roundNumber: 1,
  ordemNaRodada: 0,
  ...extra,
});
const r = (roundNumber: number, tipo: RodadaDoFluxo["tipo"], status: RodadaDoFluxo["status"] = "CONCLUIDO"): RodadaDoFluxo => ({ roundNumber, tipo, status });

describe("vagas", () => {
  it("dispensados não ocupam vaga; guardados, oferecidos e com plano ocupam", () => {
    const negocios = [n("a", "PENDENTE"), n("b", "APROVADA"), n("c", "REJEITADA")];
    expect(vagasOcupadas(negocios)).toBe(2);
    expect(vagasLivres(negocios)).toBe(1);
  });

  it("nunca passa de 3 nem fica negativo", () => {
    expect(vagasLivres([])).toBe(3);
    expect(vagasLivres([n("a", "PENDENTE"), n("b", "PENDENTE"), n("c", "PENDENTE"), n("d", "PENDENTE")])).toBe(0);
  });

  it("negócio com plano fica travado: não dispensa nem guarda de novo", () => {
    const travado = n("a", "APROVADA", { temPlano: true });
    expect(podeDispensar(travado)).toBe(false);
    expect(podeGuardar(travado)).toBe(false);
  });
});

describe("próxima rodada", () => {
  const base = { blocoBRespondido: false };

  it("sem vaga livre não há rodada", () => {
    const tres = [n("a", "APROVADA"), n("b", "APROVADA"), n("c", "APROVADA")];
    expect(proximaRodada({ rodadas: [r(1, "CATALOGO")], negocios: tres, ...base })).toBeNull();
  });

  it("depois da rodada 1, com 1 dispensado, vem uma rodada do catálogo só para a vaga livre", () => {
    const negocios = [n("a", "APROVADA"), n("b", "PENDENTE"), n("c", "REJEITADA")];
    const p = proximaRodada({ rodadas: [r(1, "CATALOGO")], negocios, ...base });
    expect(p).toMatchObject({ numero: 2, tipo: "CATALOGO", quantidade: 1, precisaDoBlocoB: false, ehFinal: false });
  });

  it("a rodada final é livre, traz sempre 3 e pede o Bloco B se ainda não foi respondido", () => {
    const negocios = [n("a", "APROVADA"), n("b", "APROVADA"), n("c", "REJEITADA")];
    const rodadas = [r(1, "CATALOGO"), r(2, "CATALOGO")];
    expect(proximaRodada({ rodadas, negocios, blocoBRespondido: false })).toMatchObject({
      numero: 3,
      tipo: "LIVRE",
      quantidade: 3,
      precisaDoBlocoB: true,
      ehFinal: true,
    });
    expect(proximaRodada({ rodadas, negocios, blocoBRespondido: true })?.precisaDoBlocoB).toBe(false);
  });

  it("depois da rodada final não há mais rodadas", () => {
    const negocios = [n("a", "REJEITADA"), n("b", "REJEITADA"), n("c", "REJEITADA")];
    const rodadas = [r(1, "CATALOGO"), r(2, "CATALOGO"), r(3, "LIVRE")];
    expect(proximaRodada({ rodadas, negocios, blocoBRespondido: true })).toBeNull();
  });

  it("uma rodada em geração bloqueia pedir outra", () => {
    const negocios = [n("a", "REJEITADA")];
    expect(proximaRodada({ rodadas: [r(1, "CATALOGO", "GERANDO")], negocios, ...base })).toBeNull();
  });

  it("uma rodada que falhou não gasta a vez: a mesma rodada é tentada de novo", () => {
    const negocios = [n("a", "REJEITADA")];
    const p = proximaRodada({ rodadas: [r(1, "CATALOGO"), r(2, "CATALOGO", "FALHOU")], negocios, ...base });
    expect(p).toMatchObject({ numero: 2, tipo: "CATALOGO" });
  });
});

describe("reabrir quando a rodada final falha", () => {
  const rodadas = [r(1, "CATALOGO"), r(2, "CATALOGO"), r(3, "LIVRE")];

  it("só reabre depois da rodada final, e só se a pessoa ficou sem nenhum negócio", () => {
    const tudoDispensado = [n("a", "REJEITADA"), n("b", "REJEITADA")];
    expect(deveReabrir({ rodadas, negocios: tudoDispensado })).toBe(true);
    expect(deveReabrir({ rodadas: rodadas.slice(0, 2), negocios: tudoDispensado })).toBe(false);
    expect(deveReabrir({ rodadas, negocios: [n("a", "REJEITADA"), n("b", "PENDENTE")] })).toBe(false);
  });

  it("reabre uma vez só", () => {
    expect(deveReabrir({ rodadas, negocios: [n("a", "REJEITADA")], jaReabriu: true })).toBe(false);
  });

  it("devolve os melhores: melhor combinação primeiro, depois a rodada e a posição", () => {
    const dispensados = [
      n("r2-0", "REJEITADA", { roundNumber: 2, ordemNaRodada: 0 }),
      n("r1-2", "REJEITADA", { roundNumber: 1, ordemNaRodada: 2 }),
      n("r1-0", "REJEITADA", { roundNumber: 1, ordemNaRodada: 0, destaque: true }),
      n("r1-1", "REJEITADA", { roundNumber: 1, ordemNaRodada: 1 }),
    ];
    expect(melhoresParaReabrir(dispensados).map((x) => x.id)).toEqual(["r1-0", "r1-1", "r1-2"]);
  });

  it("nunca devolve os que não cabem nas condições da pessoa", () => {
    const dispensados = [n("a", "REJEITADA"), n("b", "REJEITADA", { ordemNaRodada: 1 })];
    expect(melhoresParaReabrir(dispensados, new Set(["a"])).map((x) => x.id)).toEqual(["b"]);
  });
});

describe("fim da rodada final", () => {
  it("quem já tem 3 negócios (guardados ou com plano) não precisa dos novos que não decidiu", () => {
    const negocios = [
      n("a", "APROVADA"),
      n("b", "APROVADA", { temPlano: true }),
      n("c", "APROVADA"),
      n("novo1", "PENDENTE", { roundNumber: 3 }),
      n("novo2", "PENDENTE", { roundNumber: 3 }),
    ];
    expect(guardados(negocios)).toHaveLength(3);
    expect(sobrasParaFechar(negocios).map((x) => x.id)).toEqual(["novo1", "novo2"]);
  });

  it("com menos de 3 não fecha nada", () => {
    const negocios = [n("a", "APROVADA"), n("novo1", "PENDENTE", { roundNumber: 3 })];
    expect(sobrasParaFechar(negocios)).toEqual([]);
  });
});

describe("troca na rodada final", () => {
  it("troca um guardado sem plano por um novo da rodada final", () => {
    expect(podeTrocarPor({ guardado: n("a", "APROVADA"), novo: n("b", "PENDENTE", { roundNumber: 3 }), rodadaDoNovo: 3 })).toBe(true);
  });
  it("não troca um negócio com plano, nem fora da rodada final", () => {
    expect(podeTrocarPor({ guardado: n("a", "APROVADA", { temPlano: true }), novo: n("b", "PENDENTE"), rodadaDoNovo: 3 })).toBe(false);
    expect(podeTrocarPor({ guardado: n("a", "APROVADA"), novo: n("b", "PENDENTE"), rodadaDoNovo: 2 })).toBe(false);
  });
});

describe("vários motivos num campo só", () => {
  it("grava os códigos e o texto livre, e lê de volta", () => {
    const salvo = codificarMotivos(["POUCO_MERCADO", "RETORNO_BAIXO"], "  poucas escolas,  na cidade ");
    expect(lerMotivos(salvo)).toEqual({ codigos: ["POUCO_MERCADO", "RETORNO_BAIXO"], texto: "poucas escolas, na cidade" });
  });

  it("aceita registro antigo, de um motivo só, e vazio", () => {
    expect(lerMotivos("NAO_ME_VEJO")).toEqual({ codigos: ["NAO_ME_VEJO"], texto: "" });
    expect(lerMotivos(null)).toEqual({ codigos: [], texto: "" });
  });

  it("junta os motivos de vários dispensados", () => {
    const negocios = [{ status: "REJEITADA" as const, motivoDispensa: "POUCO_MERCADO,RETORNO_BAIXO|x" }];
    expect(motivosParaProximaRodada(negocios)).toEqual(["POUCO_MERCADO", "RETORNO_BAIXO"]);
  });
});

describe("motivos que orientam a próxima rodada", () => {
  it("junta só os motivos escolhidos pela pessoa, sem repetir nem usar os internos", () => {
    const negocios = [
      { status: "REJEITADA" as const, motivoDispensa: "TECNICO_DEMAIS" },
      { status: "REJEITADA" as const, motivoDispensa: "TECNICO_DEMAIS" },
      { status: "REJEITADA" as const, motivoDispensa: "NAO_CABE_NAS_CONDICOES" },
      { status: "APROVADA" as const, motivoDispensa: null },
      { status: "REJEITADA" as const, motivoDispensa: "NAO_ME_VEJO" },
    ];
    expect(motivosParaProximaRodada(negocios)).toEqual(["TECNICO_DEMAIS", "NAO_ME_VEJO"]);
  });
});
