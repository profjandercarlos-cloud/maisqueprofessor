// Regras das "vagas" de negócios do professor. Funções puras, sem banco nem IA.
//
// A pessoa nunca vê mais de 3 negócios ao mesmo tempo (as vagas) e nunca é avisada de quantas
// rodadas existem:
//   Rodada 1 e 2: negócios escolhidos do catálogo aprovado (só preenchem as vagas livres);
//   Rodada 3 (coringa, a última): criação livre, sempre com 3 opções, mesmo que reste uma vaga só.
// Um negócio dispensado some para a pessoa e fica registrado (status REJEITADA + motivo). Um
// negócio com plano criado fica travado na vaga.

export const LIMITE_DE_VAGAS = 3;
export const RODADAS_DO_CATALOGO = 2;
export const RODADA_FINAL = RODADAS_DO_CATALOGO + 1; // a criação livre

export const MOTIVOS_DE_DISPENSA = [
  { value: "TECNICO_DEMAIS", label: "Exige conhecimento técnico demais" },
  { value: "DEPENDE_DE_VENDER_PARA_EMPRESAS", label: "Depende de vender para empresas" },
  { value: "EXIGE_INVESTIMENTO", label: "Exige mais investimento do que posso fazer" },
  { value: "NAO_ME_VEJO", label: "Não me vejo fazendo isso" },
  { value: "LONGE_DA_EDUCACAO", label: "É longe demais da educação" },
] as const;

export type MotivoDeDispensa = (typeof MOTIVOS_DE_DISPENSA)[number]["value"];

// Motivos internos (nunca escolhidos pela pessoa).
export const MOTIVO_NAO_CABE = "NAO_CABE_NAS_CONDICOES"; // a geração do plano concluiu que o negócio não cabe nas condições dela
export const MOTIVO_TROCADO_NA_RODADA_FINAL = "TROCADO_NA_RODADA_FINAL";
export const MOTIVO_SOBRA_DA_RODADA = "SOBRA_DA_RODADA"; // a criação livre gera 5 e mostra 3: as outras 2 nunca foram vistas

export function motivoValido(valor: string): valor is MotivoDeDispensa {
  return MOTIVOS_DE_DISPENSA.some((m) => m.value === valor);
}

export type StatusDoNegocio = "PENDENTE" | "APROVADA" | "REJEITADA";
export type TipoDaRodada = "CATALOGO" | "LIVRE";
export type StatusDaRodada = "PENDENTE" | "GERANDO" | "VALIDANDO" | "CORRIGINDO" | "CONCLUIDO" | "FALHOU" | "PROCESSANDO" | "PRONTO";

export type NegocioDoFluxo = {
  id: string;
  status: StatusDoNegocio;
  temPlano: boolean;
  roundNumber: number;
  ordemNaRodada: number;
  destaque?: boolean;
};

export type RodadaDoFluxo = {
  roundNumber: number;
  tipo: TipoDaRodada;
  status: StatusDaRodada;
};

// "Dispensado" = status REJEITADA (a pessoa dispensou, ou o plano não coube nas condições dela).
export const estaDispensado = (n: Pick<NegocioDoFluxo, "status">) => n.status === "REJEITADA";

// Visíveis para a pessoa: tudo que não foi dispensado. Só esses ocupam vaga.
export function vagasOcupadas(negocios: NegocioDoFluxo[]): number {
  return negocios.filter((n) => !estaDispensado(n)).length;
}

export function vagasLivres(negocios: NegocioDoFluxo[]): number {
  return Math.max(0, LIMITE_DE_VAGAS - vagasOcupadas(negocios));
}

export const podeGuardar = (n: NegocioDoFluxo) => n.status === "PENDENTE" && !n.temPlano;
export const podeDispensar = (n: NegocioDoFluxo) => !estaDispensado(n) && !n.temPlano;
export const podeCriarPlano = (n: NegocioDoFluxo) => !estaDispensado(n) && !n.temPlano;
export const estaTravado = (n: NegocioDoFluxo) => n.temPlano;

export type ProximaRodada = {
  numero: number;
  tipo: TipoDaRodada;
  /** Quantos negócios gerar: nas rodadas do catálogo, as vagas livres; na final, sempre 3. */
  quantidade: number;
  /** A rodada livre usa as respostas extras (Bloco B): se ainda não foram dadas, pedir antes. */
  precisaDoBlocoB: boolean;
  /** A última busca: a pessoa precisa saber disso ao entrar. */
  ehFinal: boolean;
};

// Número da rodada em andamento ou concluída mais recente que NÃO falhou. Uma rodada que falhou
// (erro técnico) não gasta a vez da pessoa: a mesma rodada é tentada de novo.
function ultimaRodadaValida(rodadas: RodadaDoFluxo[]): number {
  return rodadas.filter((r) => r.status !== "FALHOU").reduce((m, r) => Math.max(m, r.roundNumber), 0);
}

// A pessoa só pode pedir outra rodada quando há vaga livre, nenhuma rodada está em geração e ainda
// existe rodada a oferecer. Devolve null caso contrário.
export function proximaRodada(args: {
  rodadas: RodadaDoFluxo[];
  negocios: NegocioDoFluxo[];
  blocoBRespondido: boolean;
}): ProximaRodada | null {
  const { rodadas, negocios, blocoBRespondido } = args;
  if (vagasLivres(negocios) === 0) return null;
  const emAndamento = rodadas.some((r) => !["CONCLUIDO", "PRONTO", "FALHOU"].includes(r.status));
  if (emAndamento) return null;

  const numero = ultimaRodadaValida(rodadas) + 1;
  if (numero > RODADA_FINAL) return null;
  const tipo: TipoDaRodada = numero <= RODADAS_DO_CATALOGO ? "CATALOGO" : "LIVRE";
  return {
    numero,
    tipo,
    quantidade: tipo === "CATALOGO" ? vagasLivres(negocios) : LIMITE_DE_VAGAS,
    precisaDoBlocoB: tipo === "LIVRE" && !blocoBRespondido,
    ehFinal: numero === RODADA_FINAL,
  };
}

// Negócios que a pessoa "tem": guardados ou com plano criado (e não dispensados).
export const guardados = (negocios: NegocioDoFluxo[]) =>
  negocios.filter((n) => !estaDispensado(n) && (n.status === "APROVADA" || n.temPlano));

// Na rodada final, assim que a pessoa já tem 3 negócios, os novos que ela ainda não decidiu deixam de
// ser necessários: somem (como dispensados internos), para a tela voltar a mostrar só 3.
export function sobrasParaFechar(negocios: NegocioDoFluxo[]): NegocioDoFluxo[] {
  if (guardados(negocios).length < LIMITE_DE_VAGAS) return [];
  return negocios.filter((n) => n.roundNumber === RODADA_FINAL && n.status === "PENDENTE" && !n.temPlano);
}

// Depois da rodada final, se a pessoa não ficou com nenhum negócio (dispensou tudo), o sistema
// devolve os melhores dos que ela dispensou, para ela reavaliar. Só uma vez. Nunca se reabre com
// plano criado (esses nunca foram dispensados) nem os que não cabem nas condições dela.
export function deveReabrir(args: { rodadas: RodadaDoFluxo[]; negocios: NegocioDoFluxo[]; jaReabriu?: boolean }): boolean {
  const { rodadas, negocios, jaReabriu = false } = args;
  if (jaReabriu) return false;
  const finalConcluida = rodadas.some((r) => r.roundNumber === RODADA_FINAL && ["CONCLUIDO", "PRONTO"].includes(r.status));
  return finalConcluida && vagasOcupadas(negocios) === 0;
}

// Os melhores dos dispensados, em ordem: melhor combinação (destaque) primeiro, depois a rodada
// mais antiga e a melhor posição dentro dela. `naoCabem` são ids que nunca voltam.
export function melhoresParaReabrir(
  negocios: NegocioDoFluxo[],
  naoCabem: ReadonlySet<string> = new Set(),
  quantos: number = LIMITE_DE_VAGAS,
): NegocioDoFluxo[] {
  return negocios
    .filter((n) => estaDispensado(n) && !naoCabem.has(n.id))
    .sort(
      (a, b) =>
        Number(b.destaque ?? false) - Number(a.destaque ?? false) ||
        a.roundNumber - b.roundNumber ||
        a.ordemNaRodada - b.ordemNaRodada,
    )
    .slice(0, quantos);
}

// Na rodada final a pessoa pode trocar um negócio que guardou (sem plano) por um dos novos.
export function podeTrocarPor(args: { guardado: NegocioDoFluxo; novo: NegocioDoFluxo; rodadaDoNovo: number }): boolean {
  const { guardado, novo, rodadaDoNovo } = args;
  return rodadaDoNovo === RODADA_FINAL && guardado.status === "APROVADA" && !guardado.temPlano && podeGuardar(novo);
}

// Os motivos de dispensa que orientam a rodada seguinte (sem repetir, só os escolhidos pela pessoa).
export function motivosParaProximaRodada(negocios: { status: StatusDoNegocio; motivoDispensa?: string | null }[]): MotivoDeDispensa[] {
  const motivos = new Set<MotivoDeDispensa>();
  for (const n of negocios) {
    if (n.status === "REJEITADA" && n.motivoDispensa && motivoValido(n.motivoDispensa)) motivos.add(n.motivoDispensa);
  }
  return [...motivos];
}
