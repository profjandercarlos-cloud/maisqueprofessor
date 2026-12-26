import type { Comparativo } from "@/lib/rodadas/comparativo";
import type { NegocioDaPessoa } from "@/lib/rodadas/fluxo";

export type GrupoDeComparacao = { titulo: string; itens: { negocio: NegocioDaPessoa; dados: Comparativo | null }[] };

function Nivel({ valor, nome }: { valor: 1 | 2 | 3; nome: string }) {
  return (
    <span className="tracking-[2px]" role="img" aria-label={`${nome}: ${["pouco", "médio", "muito"][valor - 1]}`}>
      <span className="text-petrol">{"●".repeat(valor)}</span>
      <span className="text-line">{"●".repeat(3 - valor)}</span>
    </span>
  );
}

function selo(n: NegocioDaPessoa) {
  if (!n.plan) return null;
  return (
    <span className="ml-1.5 rounded-full bg-gold-soft px-2 py-[1px] align-middle font-mono text-[10px] tracking-wide text-petrol uppercase">
      {n.plan.status === "ATIVO" ? "Em execução" : "Plano criado"}
    </span>
  );
}

// No formato de caminho, o que aparece primeiro é o que a pessoa vai fazer; o nome do negócio vem abaixo.
const chamada = (n: NegocioDaPessoa) => (n.emCaminho && n.subtitulo ? n.subtitulo : n.titulo);
const podeVirar = (n: NegocioDaPessoa) =>
  chamada(n) === n.titulo ? null : <span className="mt-1 block text-[12px] font-normal text-ink-muted">Pode virar: {n.titulo}</span>;

const vazio = <span className="text-ink-muted">sem dado</span>;

// Comparação sem nota e sem ranking: as mesmas informações, sempre no mesmo lugar. Tabela no
// computador; cartões curtos no celular.
export function ComparacaoDeNegocios({ grupos }: { grupos: GrupoDeComparacao[] }) {
  return (
    <section
      className="rounded-[var(--radius-app)] border border-line bg-paper-raised p-4 shadow-[var(--shadow)]"
      aria-label="Seus caminhos para começar"
    >
      <table className="hidden w-full table-fixed border-collapse text-left text-[13px] sm:table">
        <thead>
          <tr className="align-bottom text-ink-muted">
            <th className="w-[21%] pr-2 pb-2 font-normal">Caminho para começar</th>
            <th className="w-[9%] pb-2 font-normal">Horas por semana</th>
            <th className="w-[10%] pb-2 font-normal">Para começar</th>
            <th className="w-[8%] pb-2 font-normal">Precisa vender</th>
            <th className="w-[8%] pb-2 font-normal">Parte técnica</th>
            <th className="w-[28%] pr-3 pb-2 font-normal">Como gerar receita</th>
            <th className="w-[16%] pb-2 font-normal">Onde</th>
          </tr>
        </thead>
        {grupos.map((g) => (
          <tbody key={g.titulo}>
            {g.titulo ? (
              <tr>
                <td colSpan={7} className="pt-3 pb-1 font-mono text-[10.5px] tracking-[0.06em] text-gold uppercase">
                  {g.titulo}
                </td>
              </tr>
            ) : null}
            {g.itens.map(({ negocio: n, dados: c }) => (
              <tr key={n.id} className="border-t border-line align-top">
                <td className="py-2.5 pr-2">
                  <a href={`/encontrar/${n.id}`} className="font-semibold text-petrol underline underline-offset-2">
                    {chamada(n)}
                  </a>
                  {selo(n)}
                  {podeVirar(n)}
                </td>
                <td className="py-2.5 text-ink">{c ? c.horas : vazio}</td>
                <td className="py-2.5 text-ink">{c ? c.investimento : vazio}</td>
                <td className="py-2.5">{c ? <Nivel valor={c.vender} nome="Precisa vender" /> : vazio}</td>
                <td className="py-2.5">{c ? <Nivel valor={c.tecnica} nome="Parte técnica" /> : vazio}</td>
                <td className="py-2.5 pr-3 text-[12.5px] leading-[1.5] text-ink">{n.comoGerarReceita || vazio}</td>
                <td className="py-2.5 text-ink">{c ? c.onde : vazio}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>

      <div className="flex flex-col gap-4 sm:hidden">
        {grupos.map((g) => (
          <div key={g.titulo} className="flex flex-col gap-2">
            {g.titulo ? <p className="font-mono text-[10.5px] tracking-[0.06em] text-gold uppercase">{g.titulo}</p> : null}
            {g.itens.map(({ negocio: n, dados: c }) => (
              <a key={n.id} href={`/encontrar/${n.id}`} className="block rounded-lg border border-line bg-paper p-3">
                <span className="block text-[14.5px] font-semibold text-petrol">
                  {chamada(n)}
                  {selo(n)}
                </span>
                {podeVirar(n)}
                {c ? (
                  <span className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[12.5px] text-ink">
                    <span>
                      <span className="text-ink-muted">Horas: </span>
                      {c.horas}
                    </span>
                    <span>
                      <span className="text-ink-muted">Começar: </span>
                      {c.investimento}
                    </span>
                    <span>
                      <span className="text-ink-muted">Vender: </span>
                      <Nivel valor={c.vender} nome="Precisa vender" />
                    </span>
                    <span>
                      <span className="text-ink-muted">Técnica: </span>
                      <Nivel valor={c.tecnica} nome="Parte técnica" />
                    </span>
                    {n.comoGerarReceita ? (
                      <span className="col-span-2">
                        <span className="text-ink-muted">Como gerar receita: </span>
                        {n.comoGerarReceita}
                      </span>
                    ) : null}
                    <span className="col-span-2">
                      <span className="text-ink-muted">Onde: </span>
                      {c.onde}
                    </span>
                  </span>
                ) : null}
              </a>
            ))}
          </div>
        ))}
      </div>

      <p className="mt-3 text-[12px] text-ink-muted">
        Mais bolinhas cheias significa que a ideia exige mais. Toque no caminho para ver o cartão completo e testar.
      </p>
    </section>
  );
}
