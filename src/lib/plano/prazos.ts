// Prazos das metas, como data "AAAA-MM-DD". São sugestões: passar do prazo não muda nada no plano.
import { diaLocal } from "@/lib/presenca/dias";

export function somarDias(data: Date, dias: number): string {
  return diaLocal(new Date(data.getTime() + dias * 24 * 60 * 60 * 1000));
}

export function prazoPorExtenso(prazo: string): string {
  const [ano, mes, dia] = prazo.split("-");
  return `${dia}/${mes}/${ano}`;
}
