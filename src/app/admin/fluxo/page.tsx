import { db } from "@/lib/db";
import { formatDate } from "@/lib/format-date";
import {
  MOTIVOS_DE_DISPENSA,
  MOTIVO_NAO_CABE,
  MOTIVO_SOBRA_DA_RODADA,
  MOTIVO_TROCADO_NA_RODADA_FINAL,
  lerMotivos,
  vagasOcupadas,
} from "@/lib/rodadas/vagas";

const ROTULO_DO_MOTIVO: Record<string, string> = {
  ...Object.fromEntries(MOTIVOS_DE_DISPENSA.map((m) => [m.value, m.label])),
  [MOTIVO_NAO_CABE]: "Não coube nas condições (o plano concluiu isso)",
  [MOTIVO_TROCADO_NA_RODADA_FINAL]: "Trocado por um novo na última busca",
  [MOTIVO_SOBRA_DA_RODADA]: "Sobra da criação livre (nunca foi mostrada)",
};

function descreverMotivos(salvo: string | null): string {
  const { codigos, texto } = lerMotivos(salvo);
  const rotulos = codigos.map((c) => ROTULO_DO_MOTIVO[c] ?? c).join("; ") || "sem motivo";
  return texto ? `${rotulos} ("${texto}")` : rotulos;
}

const card = "rounded-lg border border-line bg-paper-raised p-4";

// Relatório do fluxo dos professores: o que foi oferecido em cada rodada, o que a pessoa guardou,
// dispensou (e por quê), quem criou plano, quem ficou sem nenhum negócio e as mensagens recebidas.
export default async function FluxoAdminPage() {
  const [diagnosticos, mensagens] = await Promise.all([
    db.diagnostic.findMany({
      where: { status: "CONCLUIDO" },
      orderBy: { updatedAt: "desc" },
      take: 60,
      include: {
        user: { select: { name: true, email: true } },
        rounds: {
          orderBy: { roundNumber: "asc" },
          include: {
            possibilities: {
              orderBy: { ordemNaRodada: "asc" },
              include: { plan: { select: { id: true, status: true } } },
            },
          },
        },
      },
    }),
    db.mensagemAdmin.findMany({
      orderBy: { createdAt: "desc" },
      take: 30,
      include: { user: { select: { name: true, email: true } } },
    }),
  ]);

  const linhas = diagnosticos.map((d) => {
    const negocios = d.rounds.flatMap((r) => r.possibilities.map((p) => ({ ...p, rodada: r.roundNumber })));
    const ocupadas = vagasOcupadas(
      negocios.map((p) => ({ id: p.id, status: p.status, temPlano: p.plan !== null, roundNumber: p.rodada, ordemNaRodada: p.ordemNaRodada })),
    );
    const finalConcluida = d.rounds.some((r) => r.roundNumber === 3 && r.status === "CONCLUIDO");
    return {
      d,
      negocios,
      semNenhum: finalConcluida && ocupadas === 0,
      reabriu: negocios.some((p) => p.reabertaEm !== null),
      criouPlano: negocios.some((p) => p.plan !== null),
    };
  });

  const resumo = {
    total: linhas.length,
    comPlano: linhas.filter((l) => l.criouPlano).length,
    usaramRodadaFinal: linhas.filter((l) => l.d.rounds.some((r) => r.roundNumber === 3)).length,
    semNenhum: linhas.filter((l) => l.semNenhum).length,
    falhas: diagnosticos.reduce((n, d) => n + d.rounds.filter((r) => r.status === "FALHOU").length, 0),
  };

  const estadoDoNegocio = (p: (typeof linhas)[number]["negocios"][number]) => {
    if (p.plan) return `Plano criado (${p.plan.status === "ATIVO" ? "em execução" : "pausado"})`;
    if (p.status === "REJEITADA") return `Dispensado: ${descreverMotivos(p.motivoDispensa)}`;
    if (p.status === "APROVADA") return "Guardado";
    return p.reabertaEm ? "Devolvido à pessoa" : "Oferecido, sem decisão";
  };

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h1 className="mb-1 font-serif text-2xl font-medium tracking-tight text-petrol">Fluxo dos professores</h1>
        <p className="mb-4 max-w-[70ch] text-[13.5px] text-ink-muted">
          O que cada professor recebeu em cada rodada, o que guardou, dispensou (e por quê) e se criou plano. Negócios
          marcados &quot;IA&quot; vieram da criação livre, fora do catálogo.
        </p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            ["Diagnósticos concluídos", resumo.total],
            ["Com plano criado", resumo.comPlano],
            ["Chegaram à última busca", resumo.usaramRodadaFinal],
            ["Ficaram sem nenhum negócio", resumo.semNenhum],
            ["Rodadas que falharam", resumo.falhas],
          ].map(([rotulo, valor]) => (
            <div key={String(rotulo)} className={card}>
              <div className="font-serif text-2xl text-petrol">{valor}</div>
              <div className="text-[12px] text-ink-muted">{rotulo}</div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="mb-3 font-serif text-lg font-medium tracking-tight text-petrol">Mensagens para a administração ({mensagens.length})</h2>
        {mensagens.length === 0 ? (
          <p className="text-[13.5px] text-ink-muted">Nenhuma mensagem ainda.</p>
        ) : (
          <ul className="flex flex-col gap-2.5">
            {mensagens.map((m) => (
              <li key={m.id} className={card}>
                <p className="text-[13.5px] leading-[1.55] whitespace-pre-line text-ink">{m.texto}</p>
                <p className="mt-1.5 text-[12px] text-ink-muted">
                  {m.user.name} · {m.user.email} · {formatDate(m.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-3 font-serif text-lg font-medium tracking-tight text-petrol">Por professor</h2>
        {linhas.length === 0 ? (
          <p className="text-[13.5px] text-ink-muted">Nenhum diagnóstico concluído ainda.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {linhas.map(({ d, negocios, semNenhum, reabriu, criouPlano }) => (
              <article key={d.id} className={card}>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-ink">
                    {d.user.name} <span className="font-normal text-ink-muted">· {d.user.email}</span>
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {criouPlano ? <span className="rounded-full bg-green-200 px-2 py-0.5 text-[11px] text-green-900">Criou plano</span> : null}
                    {reabriu ? <span className="rounded-full bg-yellow-200 px-2 py-0.5 text-[11px] text-yellow-900">Teve negócios devolvidos</span> : null}
                    {semNenhum ? <span className="rounded-full bg-red-200 px-2 py-0.5 text-[11px] text-red-900">Ficou sem nenhum negócio</span> : null}
                  </div>
                </div>
                <p className="mb-3 text-[12px] text-ink-muted">
                  Diagnóstico de {formatDate(d.createdAt)} · rodadas:{" "}
                  {d.rounds.map((r) => `${r.roundNumber} (${r.tipo === "CATALOGO" ? "catálogo" : "criação livre"}, ${r.status.toLowerCase()})`).join(" · ") || "nenhuma"}
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="text-[11px] tracking-wide text-ink-muted uppercase">
                        <th className="py-1 pr-3">Rodada</th>
                        <th className="py-1 pr-3">Negócio</th>
                        <th className="py-1 pr-3">Origem</th>
                        <th className="py-1">Situação</th>
                      </tr>
                    </thead>
                    <tbody>
                      {negocios.map((p) => (
                        <tr key={p.id} className="border-t border-line align-top">
                          <td className="py-1.5 pr-3 whitespace-nowrap">{p.rodada}</td>
                          <td className="py-1.5 pr-3">{p.titulo}</td>
                          <td className="py-1.5 pr-3 whitespace-nowrap">{p.ideiaId ? "Catálogo" : "IA"}</td>
                          <td className="py-1.5">{estadoDoNegocio(p)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
