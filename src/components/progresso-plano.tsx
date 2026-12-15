import { STATUS_ACAO_META, type StatusAcao } from "@/lib/plano/acoes";
import {
  METAS,
  acoesDaMeta,
  estadoDaMeta,
  medalhasConquistadas,
  type AcaoDaMeta,
  type Trilha,
} from "@/lib/plano/metas";

// Um segmento por meta: verde = concluída, âmbar = em andamento, apagado = ainda não começada.
export function ProgressoPlano({ acoes, trilha }: { acoes: AcaoDaMeta[]; trilha: Trilha }) {
  const concluidas = medalhasConquistadas(acoes, trilha);

  return (
    <div>
      <p className="mb-2 font-serif text-[19px] font-medium tracking-tight text-petrol">
        {concluidas} de {METAS.length} metas concluídas
      </p>
      <div className="flex gap-1" role="img" aria-label={`${concluidas} de ${METAS.length} metas concluídas`}>
        {METAS.map((meta) => {
          const concluida = estadoDaMeta(acoes, trilha, meta) === "CONCLUIDA";
          const comecada = acoesDaMeta(acoes, trilha, meta).some((a) => a.status !== "A_FAZER");
          const cor = concluida ? STATUS_ACAO_META.CONCLUIDA.cor : comecada ? STATUS_ACAO_META.EM_ANDAMENTO.cor : "var(--line)";
          return <span key={meta} title={`Meta ${meta}`} className="h-2.5 flex-1 rounded-full" style={{ background: cor }} />;
        })}
      </div>
    </div>
  );
}

// Selo de estado (usado nas listas e no cabeçalho de cada ação).
export function SeloStatusAcao({ status }: { status: StatusAcao }) {
  const meta = STATUS_ACAO_META[status];
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-[3px] font-mono text-[10px] font-semibold tracking-wide uppercase"
      style={{ color: meta.cor, background: meta.corFundo }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: meta.cor }} />
      {meta.rotulo}
    </span>
  );
}
