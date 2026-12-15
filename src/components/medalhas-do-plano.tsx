import { Medal } from "@/components/medal";
import { LEVEL_LABELS, LEVEL_ORDER } from "@/lib/plano/evolucao";
import { MEDALHAS_DAS_METAS, METAS, estadoDaMeta, type AcaoDaMeta, type Trilha } from "@/lib/plano/metas";

// Três medalhas, uma por meta. Marcam que a experiência foi feita e avaliada, não que o negócio deu certo.
export function MedalhasDoPlano({ acoes, trilha }: { acoes: AcaoDaMeta[]; trilha: Trilha }) {
  return (
    <ol className="grid grid-cols-3 gap-2">
      {METAS.map((meta) => {
        const conquistada = estadoDaMeta(acoes, trilha, meta) === "CONCLUIDA";
        const nivel = LEVEL_ORDER[meta];
        return (
          <li key={meta} className="flex flex-col items-center gap-1.5 text-center">
            <Medal level={conquistada ? nivel : "iniciando"} size={38} />
            <span className={`text-[11.5px] leading-[1.25] font-medium ${conquistada ? "text-ink" : "text-ink-muted"}`}>
              {MEDALHAS_DAS_METAS[meta]}
            </span>
            <span className="font-mono text-[9px] tracking-wide text-ink-muted uppercase">{LEVEL_LABELS[nivel]}</span>
          </li>
        );
      })}
    </ol>
  );
}
