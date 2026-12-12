// A rodada "coringa": criação livre pelo motor de IA, usada só quando a pessoa não encontrou o que
// procurava no catálogo. Aqui ficam o que a rodada precisa antes (criar com o contexto das
// dispensas) e depois (mostrar só 3 dos 5 que o motor gera), além de fechar as sobras e reabrir os
// melhores quando a pessoa fica sem nenhum negócio.
import { db } from "@/lib/db";
import { carregarFluxo, paraNegocioDoFluxo } from "./fluxo";
import {
  LIMITE_DE_VAGAS,
  MOTIVOS_DE_DISPENSA,
  MOTIVO_NAO_CABE,
  MOTIVO_SOBRA_DA_RODADA,
  deveReabrir,
  lerMotivos,
  melhoresParaReabrir,
  motivosParaProximaRodada,
  sobrasParaFechar,
} from "./vagas";

const rotuloDoMotivo = (v: string) => MOTIVOS_DE_DISPENSA.find((m) => m.value === v)?.label ?? v;

// Cria a rodada livre (a última) com o que a pessoa já viu e disse. Devolve o id, ou null se agora
// não for o momento (sem rodada final disponível ou Bloco B ainda não respondido).
export async function criarRodadaLivre(userId: string): Promise<string | null> {
  const fluxo = await carregarFluxo(userId);
  const prox = fluxo.proxima;
  if (!fluxo.diagnostic || !prox || prox.tipo !== "LIVRE" || prox.precisaDoBlocoB) return null;

  const dispensados = fluxo.todos.filter((n) => n.status === "REJEITADA" && n.motivoDispensa !== MOTIVO_SOBRA_DA_RODADA);
  const guardados = fluxo.visiveis.filter((n) => n.status === "APROVADA" || n.plan);
  const motivos = motivosParaProximaRodada(fluxo.todos);

  const linhas = [
    "A pessoa já viu negócios escolhidos do nosso catálogo e não encontrou o que procurava. Crie opções NOVAS, claramente diferentes de todas as abaixo.",
  ];
  if (dispensados.length > 0) linhas.push(`Negócios que ela dispensou (não repita nem proponha variações): ${dispensados.map((n) => n.titulo).join("; ")}.`);
  if (motivos.length > 0) linhas.push(`Motivos que ela deu: ${motivos.map(rotuloDoMotivo).join("; ")}. As novas opções devem responder a isso.`);
  const escritos = dispensados.map((n) => lerMotivos(n.motivoDispensa).texto).filter(Boolean);
  if (escritos.length > 0) linhas.push(`O que ela escreveu ao dispensar: ${escritos.join("; ")}.`);
  if (guardados.length > 0) linhas.push(`Negócios que ela guardou (as novas devem ser diferentes ou complementares): ${guardados.map((n) => n.titulo).join("; ")}.`);

  const round = await db.generationRound.create({
    data: {
      diagnosticId: fluxo.diagnostic.id,
      roundNumber: prox.numero,
      tipo: "LIVRE",
      vagas: LIMITE_DE_VAGAS,
      motivosDaRodada: motivos,
      feedbackText: linhas.join("\n"),
      status: "PENDENTE",
    },
  });
  return round.id;
}

// O motor livre gera 5 possibilidades; a pessoa vê só 3 (a melhor combinação primeiro). As outras 2
// ficam registradas como sobra, nunca mostradas.
export async function ajustarRodadaLivre(roundId: string): Promise<void> {
  const geradas = await db.possibility.findMany({
    where: { roundId },
    orderBy: [{ destaque: "desc" }, { createdAt: "asc" }],
    select: { id: true },
  });
  const agora = new Date();
  for (const [i, p] of geradas.entries()) {
    if (i < LIMITE_DE_VAGAS) {
      await db.possibility.update({ where: { id: p.id }, data: { ordemNaRodada: i } });
    } else {
      await db.possibility.update({
        where: { id: p.id },
        data: { status: "REJEITADA", motivoDispensa: MOTIVO_SOBRA_DA_RODADA, dispensadaEm: agora, ordemNaRodada: i },
      });
    }
  }
}

// Quem já tem 3 negócios não precisa dos novos que ainda não decidiu: somem, e a tela volta a mostrar 3.
export async function fecharSobrasSeCompleto(userId: string): Promise<void> {
  const fluxo = await carregarFluxo(userId);
  const sobras = sobrasParaFechar(fluxo.todos.map(paraNegocioDoFluxo));
  if (sobras.length === 0) return;
  await db.possibility.updateMany({
    where: { id: { in: sobras.map((s) => s.id) } },
    data: { status: "REJEITADA", motivoDispensa: MOTIVO_SOBRA_DA_RODADA, dispensadaEm: new Date() },
  });
}

// Depois da rodada final, se a pessoa dispensou tudo: devolve os melhores que ela já dispensou
// (uma vez só). Devolve quantos foram reabertos.
export async function reabrirSeNecessario(userId: string): Promise<number> {
  const fluxo = await carregarFluxo(userId);
  const negocios = fluxo.todos.map(paraNegocioDoFluxo);
  const jaReabriu = fluxo.todos.some((n) => n.reabertaEm !== null);
  if (!deveReabrir({ rodadas: fluxo.rodadas, negocios, jaReabriu })) return 0;

  // Nunca volta o que não cabe nas condições dela, nem o que ela nunca chegou a ver.
  const naoVoltam = new Set(
    fluxo.todos.filter((n) => n.motivoDispensa === MOTIVO_NAO_CABE || n.motivoDispensa === MOTIVO_SOBRA_DA_RODADA).map((n) => n.id),
  );
  const melhores = melhoresParaReabrir(negocios, naoVoltam);
  if (melhores.length === 0) return 0;
  await db.possibility.updateMany({
    where: { id: { in: melhores.map((m) => m.id) } },
    data: { status: "PENDENTE", reabertaEm: new Date() },
  });
  return melhores.length;
}
