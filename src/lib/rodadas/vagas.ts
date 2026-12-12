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

export const GRUPOS_DE_MOTIVOS = ["Sobre o retorno", "Sobre o que exige", "Sobre você"] as const;

export const MOTIVOS_DE_DISPENSA = [
  { value: "POUCO_MERCADO", grupo: "Sobre o retorno", label: "Acho que tem pouco mercado ou muita concorrência" },
  { value: "RETORNO_BAIXO", grupo: "Sobre o retorno", label: "O retorno financeiro parece baixo" },
  { value: "RETORNO_DEMORADO", grupo: "Sobre o retorno", label: "Vai demorar demais para dar dinheiro" },
  { value: "TECNICO_DEMAIS", grupo: "Sobre o que exige", label: "Exige conhecimento técnico demais" },
  { value: "EXIGE_INVESTIMENTO", grupo: "Sobre o que exige", label: "Exige mais investimento do que posso fazer" },
  { value: "EXIGE_TEMPO", grupo: "Sobre o que exige", label: "Exige mais tempo do que tenho" },
  { value: "DEPENDE_DE_VENDER_PARA_EMPRESAS", grupo: "Sobre o que exige", label: "Depende muito de vender e conquistar clientes" },
  { value: "NAO_ME_VEJO", grupo: "Sobre você", label: "Não me vejo fazendo isso" },
  { value: "LONGE_DA_EDUCACAO", grupo: "Sobre você", label: "É longe demais da educação" },
  { value: "PERTO_DEMAIS_DA_SALA", grupo: "Sobre você", label: "É parecido demais com a sala de aula" },
  { value: "OUTRO", grupo: "Sobre você", label: "Outro motivo" },
] as const;

export type MotivoDeDispensa = (typeof MOTIVOS_DE_DISPENSA)[number]["value"];

// Motivos internos (nunca escolhidos pela pessoa).
export const MOTIVO_NAO_CABE = "NAO_CABE_NAS_CONDICOES"; // a geração do plano concluiu que o negócio não cabe nas condições dela
export const MOTIVO_TROCADO_NA_RODADA_FINAL = "TROCADO_NA_RODADA_FINAL";
export const MOTIVO_SOBRA_DA_RODADA = "SOBRA_DA_RODADA"; // a criação livre gera 5 e mostra 3: as outras 2 nunca foram vistas

export function motivoValido(valor: string): valor is MotivoDeDispensa {
  return MOTIVOS_DE_DISPENSA.some((m) => m.value === valor);
}

// A pessoa pode marcar vários motivos e escrever um. No banco eles vivem num campo só:
// "POUCO_MERCADO,RETORNO_BAIXO|texto livre". Os motivos internos (sistema) ficam sozinhos.
export function codificarMotivos(motivos: MotivoDeDispensa[], texto = ""): string {
  const limpo = texto.replace(/\s+/g, " ").trim().slice(0, 200);
  return limpo ? `${motivos.join(",")}|${limpo}` : motivos.join(",");
}

export function lerMotivos(salvo: string | null | undefined): { codigos: string[]; texto: string } {
  if (!salvo) return { codigos: [], texto: "" };
  const corte = salvo.indexOf("|");
  const codigos = (corte === -1 ? salvo : salvo.slice(0, corte)).split(",").filter(Boolean);
  return { codigos, texto: corte === -1 ? "" : salvo.slice(corte + 1) };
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
    if (n.status !== "REJEITADA") continue;
    for (const codigo of lerMotivos(n.motivoDispensa).codigos) if (motivoValido(codigo)) motivos.add(codigo);
  }
  return [...motivos];
}
