// Campos do formato 2 da ficha com valores neutros, para os testes montarem fichas completas
// sem repetir tudo (cada teste sobrescreve só o que está testando).
import type { FichaIdeia } from "./ficha";

export const CAMPOS_DO_FORMATO_2: Pick<
  FichaIdeia,
  | "formato"
  | "horasRitmoNormal"
  | "comoGanha"
  | "recorrencia"
  | "semanasAtePrimeiraReceita"
  | "canaisDoPrimeiroCliente"
  | "disciplinasQueAjudam"
  | "formalizacao"
  | "dependenciaDeLugar"
  | "evidenciaDeDemanda"
> = {
  formato: 2,
  horasRitmoNormal: { minimo: 6, maximo: 14 },
  comoGanha: ["projeto"],
  recorrencia: "mista",
  semanasAtePrimeiraReceita: "de_5_a_8",
  canaisDoPrimeiroCliente: ["conhecidos"],
  disciplinasQueAjudam: [],
  formalizacao: "emite_nota",
  dependenciaDeLugar: "nenhuma",
  evidenciaDeDemanda: "forte",
};
