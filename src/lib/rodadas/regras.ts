// Regras dos negócios do professor. Funções puras, sem banco nem IA.
//
// A pessoa recebe no máximo 8 negócios, em duas rodadas:
//   Rodada 1: 4 escolhidos do catálogo aprovado, depois do diagnóstico;
//   Rodada 2 (refino, opcional e quando quiser): mais 4, pela criação livre, depois de 6 perguntas.
// Não há outras buscas. Ela pode ARQUIVAR um negócio (dizendo o motivo) e trazer de volta, e
// criar até 3 planos de ações, um em execução por vez. Negócio com plano não pode ser arquivado.
// No banco, "arquivado" é o status REJEITADA.

export const NEGOCIOS_POR_RODADA = 4;
export const RODADA_DO_CATALOGO = 1;
export const RODADA_DE_REFINO = 2;
export const LIMITE_DE_PLANOS = 3;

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

// Motivo interno (nunca escolhido pela pessoa).
export const MOTIVO_NAO_CABE = "NAO_CABE_NAS_CONDICOES"; // a geração do plano concluiu que o negócio não cabe nas condições dela
export const MOTIVO_SOBRA_DA_RODADA = "SOBRA_DA_RODADA"; // a criação livre gera 5 e mostra 4: o outro nunca foi visto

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

export type NegocioDoFluxo = {
  id: string;
  status: StatusDoNegocio;
  temPlano: boolean;
};

export type RodadaDoFluxo = {
  roundNumber: number;
  tipo: TipoDaRodada;
  status: string;
};

export const estaArquivado = (n: Pick<NegocioDoFluxo, "status">) => n.status === "REJEITADA";
export const podeArquivar = (n: NegocioDoFluxo) => !estaArquivado(n) && !n.temPlano;
export const podeRestaurar = (n: Pick<NegocioDoFluxo, "status"> & { motivoDispensa?: string | null }) =>
  estaArquivado(n) && !lerMotivos(n.motivoDispensa).codigos.some((c) => c === MOTIVO_SOBRA_DA_RODADA || c === MOTIVO_NAO_CABE);
export const podeCriarPlano = (n: NegocioDoFluxo, planosCriados: number) =>
  !estaArquivado(n) && !n.temPlano && planosCriados < LIMITE_DE_PLANOS;

const CONCLUIDA = ["CONCLUIDO", "PRONTO"];

// O refino aparece depois que a primeira rodada ficou pronta, enquanto não existir uma rodada de
// refino válida (uma que falhou por erro técnico não conta: pode ser tentada de novo).
export function refinoDisponivel(rodadas: RodadaDoFluxo[]): boolean {
  const primeiraPronta = rodadas.some((r) => r.roundNumber === RODADA_DO_CATALOGO && CONCLUIDA.includes(r.status));
  const jaRefinou = rodadas.some((r) => r.roundNumber === RODADA_DE_REFINO && r.status !== "FALHOU");
  return primeiraPronta && !jaRefinou;
}

// Os motivos de arquivamento, que orientam o refino (sem repetir, só os escolhidos pela pessoa).
export function motivosArquivados(negocios: { status: StatusDoNegocio; motivoDispensa?: string | null }[]): MotivoDeDispensa[] {
  const motivos = new Set<MotivoDeDispensa>();
  for (const n of negocios) {
    if (n.status !== "REJEITADA") continue;
    for (const codigo of lerMotivos(n.motivoDispensa).codigos) if (motivoValido(codigo)) motivos.add(codigo);
  }
  return [...motivos];
}
