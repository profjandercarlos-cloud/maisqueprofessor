// Os números do cartão de um negócio do catálogo: o começo (estimado na ficha) ao lado do cenário de
// 5 anos do catálogo (simulação, não promessa). Nada aqui é estimativa nova.
import { lerConteudo } from "@/lib/ideias/conteudo";
import { INVESTIMENTOS, lerFicha } from "@/lib/ideias/ficha";

export type NumerosDoCartao = {
  comeco: { horas: string; investimento: string };
  cincoAnos: { horas: string; faturamento: string; sobra: string };
};

export function emReais(valor: number): string {
  if (valor >= 1000) return `R$ ${String(Math.round(valor / 100) / 10).replace(".", ",")} mil`;
  return `R$ ${Math.round(valor)}`;
}

const faixa = (min: number, max: number) => (min === max ? `${min} h` : `${min} a ${max} h`);

export function numerosDoCartao(ideia: { ficha: unknown; conteudo: unknown } | null | undefined): NumerosDoCartao | null {
  if (!ideia) return null;
  const ficha = lerFicha(ideia.ficha);
  const conteudo = lerConteudo(ideia.conteudo);
  if (!ficha || !conteudo) return null;
  const { horasSemana, simulacao } = conteudo.cincoAnos;
  return {
    comeco: {
      horas: faixa(ficha.horasSemanaInicio.minimo, ficha.horasSemanaInicio.maximo),
      investimento: INVESTIMENTOS.find((i) => i.value === ficha.investimentoInicial)?.label.toLowerCase().replace("r$", "R$") ?? "",
    },
    cincoAnos: {
      horas: faixa(horasSemana.minimo, horasSemana.maximo),
      faturamento: emReais(simulacao.faturamentoMensal),
      sobra: emReais(simulacao.remuneracaoDono),
    },
  };
}
