import type { Diagnostic } from "@/generated/prisma/client";
import { deepGet } from "@/lib/wizard/deep-set";
import { otherDetailPath, type WizardStep } from "@/lib/wizard/step-types";
import { getStepsDoBloco, getStepsForRoute } from "@/lib/diagnostico/steps";

const BLOCK_TITLES: Record<number, string> = {
  1: "DIREÇÃO DA BUSCA",
  2: "EVIDÊNCIAS REAIS",
  3: "INTERESSES E MOBILIZAÇÃO",
  4: "FUTURO PROFISSIONAL",
  5: "FORMAS DE CRIAR VALOR",
  6: "VIABILIDADE ECONÔMICA",
  7: "CONDIÇÕES PRÁTICAS",
};

const INTENTION_LABELS: Record<string, string> = {
  SAIR: "Quero construir uma saída da sala de aula.",
  COMPLEMENTAR: "Quero continuar na educação, mas desenvolver outra atividade.",
  NAO_SEI: "Ainda não sei se quero sair.",
  JA_FORA_DA_SALA: "Já estou fora da sala de aula e quero encontrar uma nova direção.",
};

// Perguntas na ordem dos blocos (o diagnóstico é dividido em A e B, que misturam blocos).
function emOrdemDeBloco(steps: WizardStep[]): WizardStep[] {
  return [...steps].sort((a, b) => a.block - b.block);
}

// "A" = só o Bloco A (o que todos respondem); "AB" = também o Bloco B (criação livre).
export type PerguntasLidas = "A" | "AB";

const SEM_RESPOSTA = "não informado";
const SKIP_SENTINEL = "__SEM_RESPOSTA__";

function formatAnswer(step: WizardStep, answers: Record<string, unknown>): string {
  if (step.type === "intention") return "";

  const value = deepGet(answers, step.path);

  switch (step.type) {
    case "textarea": {
      if (value === SKIP_SENTINEL) return "não teve / não se aplica (confirmado pela pessoa)";
      const text = typeof value === "string" ? value.trim() : "";
      return text || SEM_RESPOSTA;
    }
    case "number": {
      return typeof value === "number" ? String(value) : SEM_RESPOSTA;
    }
    case "single-select": {
      const opt = step.options.find((o) => o.value === value);
      let label = opt?.label ?? SEM_RESPOSTA;
      if (step.allowOther && value === "outro") {
        const detail = deepGet(answers, otherDetailPath(step.path));
        if (typeof detail === "string" && detail.trim()) label += ` (${detail.trim()})`;
      }
      return label;
    }
    case "multi-select": {
      const values = Array.isArray(value) ? (value as string[]) : [];
      if (values.length === 0) return SEM_RESPOSTA;
      let label = values.map((v) => step.options.find((o) => o.value === v)?.label ?? v).join("; ");
      if (step.allowOther && values.includes("outro")) {
        const detail = deepGet(answers, otherDetailPath(step.path));
        if (typeof detail === "string" && detail.trim()) label += ` (Outro: ${detail.trim()})`;
      }
      return label;
    }
    case "situation": {
      const fields = (value ?? {}) as Record<string, string>;
      return step.fields.map((f) => `  - ${f.label} ${fields[f.key] || SEM_RESPOSTA}`).join("\n");
    }
    case "matrix": {
      const rows = (value ?? {}) as Record<string, string>;
      return step.rows
        .map((row) => {
          const level = step.levels.find((l) => l.value === rows[row.value]);
          return `  - ${row.label}: ${level?.label ?? SEM_RESPOSTA}`;
        })
        .join("\n");
    }
    default:
      return SEM_RESPOSTA;
  }
}

// Monta a mensagem de usuário legível que o motor de IA recebe — formato
// sugerido em Questionario_Descoberta_Unificado_MaisQueProfessor.docx.
export function formatDiagnosticInput(
  diagnostic: Pick<Diagnostic, "intention" | "answers">,
  perguntas: PerguntasLidas = "A",
) {
  const answers = diagnostic.answers as Record<string, unknown>;
  const lines: string[] = [`INTENÇÃO DECLARADA: ${INTENTION_LABELS[diagnostic.intention]}`];
  // O produto só trata de criação de negócio. As instruções do motor livre ainda leem esta linha da rota.
  lines.push("ROTA PROFISSIONAL ESCOLHIDA: Nova forma de atuação — serviços, produtos, ferramentas, conteúdo ou negócio.");

  let currentBlock = 0;
  const steps = emOrdemDeBloco(perguntas === "A" ? getStepsDoBloco("A") : getStepsForRoute());
  for (const step of steps) {
    if (step.type === "intention") continue;

    if (step.block !== currentBlock) {
      currentBlock = step.block;
      lines.push("", `BLOCO ${currentBlock} — ${BLOCK_TITLES[currentBlock]}`);
    }

    const answer = formatAnswer(step, answers);
    if (step.type === "situation" || step.type === "matrix") {
      lines.push(`[${step.slug}] ${step.question}`);
      lines.push(answer);
    } else {
      lines.push(`[${step.slug}] ${step.question} ${answer}`);
    }
  }

  return lines.join("\n");
}

// Títulos dos blocos para a pessoa ler. BLOCK_TITLES (acima) é o que a IA recebe e não muda.
const TITULO_DO_BLOCO_NA_TELA: Record<number, string> = {
  2: "Suas experiências reais",
  3: "O que te interessa e mobiliza",
  4: "Seu futuro profissional",
  5: "Como você quer trabalhar",
  6: "Sua realidade financeira",
  7: "Suas condições práticas",
};

export type BlocoDeRespostas = {
  titulo: string;
  itens: { pergunta: string; resposta: string }[];
};

// As mesmas respostas que o motor de IA recebe, mas separadas por bloco e por
// pergunta, para a pessoa reler o que respondeu (tela "Minhas respostas").
export function listarRespostas(diagnostic: Pick<Diagnostic, "intention" | "answers">): BlocoDeRespostas[] {
  const answers = diagnostic.answers as Record<string, unknown>;
  const blocos: BlocoDeRespostas[] = [
    {
      titulo: "Sua direção",
      itens: [
        { pergunta: "O que você deseja em relação à sala de aula neste momento?", resposta: INTENTION_LABELS[diagnostic.intention] },
      ],
    },
  ];

  // As perguntas extras (Bloco B) só entram se a pessoa chegou a respondê-las.
  const respondeuB = getStepsDoBloco("B").some((s) => s.type !== "intention" && deepGet(answers, s.path) !== undefined);
  const lidas = emOrdemDeBloco(respondeuB ? getStepsForRoute() : getStepsDoBloco("A"));

  let atual: BlocoDeRespostas | null = null;
  let blocoAtual = 0;
  for (const step of lidas) {
    // A intenção já está em "Sua direção".
    if (step.type === "intention") continue;
    // O bloco 1 (direção da busca) se junta a "Sua direção", que já abre a lista.
    if (step.block === 1) {
      blocos[0].itens.push({ pergunta: step.question, resposta: formatAnswer(step, answers) });
      continue;
    }
    if (step.block !== blocoAtual) {
      blocoAtual = step.block;
      atual = { titulo: TITULO_DO_BLOCO_NA_TELA[blocoAtual] ?? `Bloco ${blocoAtual}`, itens: [] };
      blocos.push(atual);
    }
    atual?.itens.push({ pergunta: step.question, resposta: formatAnswer(step, answers) });
  }
  return blocos;
}
