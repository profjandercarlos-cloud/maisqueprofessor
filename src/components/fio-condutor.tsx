// Mostrado ANTES dos 5 caminhos: o fio condutor é o centro. Uma frase que o define e o que a pessoa consegue
// fazer com ele, sem recontar a história dela.
export function FioCondutorDaPessoa({ fio }: { fio: { nome: string; explicacao: string; habilidades: string[] } | null }) {
  if (!fio?.nome) return null;
  return (
    <section className="mb-6 overflow-hidden rounded-[var(--radius-app)] border border-gold bg-gold-soft px-5 py-[18px]" aria-label="Seu fio condutor">
      <span className="mb-1.5 block font-mono text-[10px] tracking-[0.1em] text-gold uppercase">Seu fio condutor</span>
      <h2 className="mb-2 font-serif text-[21px] font-medium tracking-tight text-petrol">{fio.nome}</h2>
      <p className="text-[14px] leading-[1.6] text-ink">{fio.explicacao}</p>
      {fio.habilidades.length > 0 ? (
        <>
          <p className="mt-3 mb-1 text-[13.5px] font-semibold text-ink">Com esse fio, você consegue:</p>
          <ul className="list-disc pl-5 text-[14px] leading-[1.6] text-ink">
            {fio.habilidades.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </>
      ) : null}
      <p className="mt-3 border-t border-gold/30 pt-3 text-[12.5px] leading-[1.5] text-ink-muted">
        Cada caminho abaixo usa esse fio de um jeito. Não se reconheceu em algum? Você pode trocar.
      </p>
    </section>
  );
}
