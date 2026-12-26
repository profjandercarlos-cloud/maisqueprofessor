import type { FioCondutor } from "@/lib/ai-engine/selecao-catalogo-openai";

// Mostrado ANTES das 5 ideias: o que as respostas da pessoa revelam sobre o valor que ela entrega. É o
// critério com que as ideias foram escolhidas, então vem primeiro.
export function FioCondutorDaPessoa({ fio }: { fio: Pick<FioCondutor, "nome" | "explicacao" | "nichoSecundario"> | null }) {
  if (!fio?.nome) return null;
  return (
    <section className="mb-6 overflow-hidden rounded-[var(--radius-app)] border border-gold bg-gold-soft px-5 py-[18px]" aria-label="Seu fio condutor">
      <span className="mb-1.5 block font-mono text-[10px] tracking-[0.1em] text-gold uppercase">Seu fio condutor</span>
      <h2 className="mb-2 font-serif text-[21px] font-medium tracking-tight text-petrol">{fio.nome}</h2>
      <p className="text-[14px] leading-[1.6] text-ink">{fio.explicacao}</p>
      {fio.nichoSecundario ? (
        <p className="mt-2 text-[13px] leading-[1.5] text-ink-muted">
          <span className="font-semibold text-ink">Também vale notar: </span>
          {fio.nichoSecundario}
        </p>
      ) : null}
      <p className="mt-3 border-t border-gold/30 pt-3 text-[12.5px] leading-[1.5] text-ink-muted">
        Os caminhos abaixo são formas diferentes de colocar isso em prática. Não se reconheceu em algum? Você pode trocar.
      </p>
    </section>
  );
}
