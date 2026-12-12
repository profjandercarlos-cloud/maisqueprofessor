"use server";

import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import type { Intention, Prisma } from "@/generated/prisma/client";
import { blocoDaPergunta, getNextSlug, getStepBySlug } from "@/lib/diagnostico/steps";
import {
  getDiagnosticoParaBlocoB,
  getDiagnosticoParaRevisao,
  getOrCreateActiveDiagnostic,
} from "@/lib/diagnostico/get-active-diagnostic";
import { acaoSemSubstancia, lerMetaFinanceira, problemaNoTexto } from "@/lib/diagnostico/qualidade";
import { deepGet, deepSet } from "@/lib/wizard/deep-set";
import { otherDetailPath } from "@/lib/wizard/step-types";

const SKIP_SENTINEL = "__SEM_RESPOSTA__";
const GENERIC_ACAO_ANSWERS = ["ajudei", "participei", "dei suporte", "ajudei a organizar", "dei apoio"];
const META_FINANCEIRA_SLUG = "meta-financeira-mensal";

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export async function saveStep(slug: string, formData: FormData) {
  const user = await requireActiveAccess();

  const bloco = blocoDaPergunta(slug);
  if (!bloco) redirect("/diagnostico/intencao");

  // Modo conferência: a pessoa voltou de /diagnostico/concluido para corrigir uma resposta antes de
  // gerar os negócios. Ao salvar, volta para a conferência em vez de seguir para a próxima pergunta.
  const revisao = bloco === "A" && formData.get("revisao") === "1";
  // O Bloco B vem depois do diagnóstico concluído (criação livre); o A é o diagnóstico em si.
  const diagnostic =
    bloco === "B"
      ? await getDiagnosticoParaBlocoB(user.id)
      : revisao
        ? await getDiagnosticoParaRevisao(user.id)
        : await getOrCreateActiveDiagnostic(user.id);
  if (!diagnostic) redirect(bloco === "B" ? "/" : "/diagnostico/concluido");

  const step = getStepBySlug(slug);
  if (!step) redirect("/diagnostico/intencao");
  // Trocar a intenção mudaria o sentido das respostas: isso não se corrige por aqui.
  if (revisao && step.type === "intention") redirect("/diagnostico/concluido");

  const currentAnswers = diagnostic.answers as Record<string, unknown>;

  let intention: Intention | undefined;
  let answers: Record<string, unknown> = currentAnswers;
  // Sempre grava o que a pessoa digitou/selecionou nesta tentativa, mesmo
  // quando a validação falha — só decide se avança pra próxima pergunta ou
  // volta com erro no final, depois de já ter salvo. Sem isso, uma falha de
  // validação (ex.: não bateu o mínimo de caracteres) apagava o que a
  // pessoa tinha acabado de escrever, porque a tela seguinte recarregava a
  // partir do banco (que nunca chegou a ser atualizado).
  let errorMessage: string | null = null;

  const exigirDetalheDeOutro = (marcouOutro: boolean, detalhe: string) => {
    if (marcouOutro && detalhe.length < 3) {
      errorMessage = 'Você marcou "Outro": escreva no campo abaixo qual é, para eu entender a sua resposta.';
    }
  };

  switch (step.type) {
    case "intention": {
      const value = String(formData.get("value") ?? "");
      if (!["SAIR", "COMPLEMENTAR", "NAO_SEI", "JA_FORA_DA_SALA"].includes(value)) {
        errorMessage = "Selecione uma opção.";
        break;
      }
      intention = value as Intention;
      break;
    }
    case "textarea": {
      const skip = step.allowSkipWithCheckbox && formData.get("skip") === "on";
      if (skip) {
        answers = deepSet(answers, step.path, SKIP_SENTINEL);
        break;
      }
      const value = String(formData.get("value") ?? "").trim();
      answers = deepSet(answers, step.path, value);
      if (!step.optional && !value) {
        errorMessage = "Este campo é obrigatório.";
      } else if (value && step.minChars && value.length < step.minChars) {
        errorMessage = `Escreva pelo menos ${step.minChars} caracteres.`;
      } else if (value && step.maxChars && value.length > step.maxChars) {
        errorMessage = `Escreva no máximo ${step.maxChars} caracteres.`;
      } else if (value && step.minChars) {
        // Só onde há mínimo: texto sem sentido não pode servir só para bater o número de caracteres.
        errorMessage = problemaNoTexto(value, step.minChars);
      } else if (value && slug === META_FINANCEIRA_SLUG && !lerMetaFinanceira(value)) {
        errorMessage =
          "Informe um valor ou uma faixa em reais, por mês (ex.: R$ 5.000, ou entre R$ 4.000 e R$ 6.000). Se preferir não informar, deixe em branco.";
      }
      break;
    }
    case "number": {
      const value = Number(formData.get("value"));
      if (Number.isNaN(value) || value < step.min || value > step.max) {
        errorMessage = `Informe um valor entre ${step.min} e ${step.max}.`;
        break;
      }
      answers = deepSet(answers, step.path, value);
      break;
    }
    case "single-select": {
      const value = String(formData.get("value") ?? "");
      const detail = String(formData.get("outro_detalhe") ?? "").trim();
      if (step.allowOther) {
        answers = deepSet(answers, otherDetailPath(step.path), detail);
      }
      if (!value) {
        errorMessage = "Selecione uma opção.";
        break;
      }
      answers = deepSet(answers, step.path, value);
      if (step.allowOther) exigirDetalheDeOutro(value === "outro", detail);
      break;
    }
    case "multi-select": {
      const values = formData.getAll("value").map(String);
      answers = deepSet(answers, step.path, values);
      const detail = String(formData.get("outro_detalhe") ?? "").trim();
      if (step.allowOther) {
        answers = deepSet(answers, otherDetailPath(step.path), detail);
      }
      const min = step.minSelect ?? 0;
      const max = step.maxSelect ?? Infinity;
      if (values.length > 1 && values.includes("nenhuma")) {
        errorMessage = 'A opção "Nenhuma" não combina com as outras: marque só ela, ou só as que se aplicam.';
      } else if (values.length < min) {
        errorMessage = `Selecione pelo menos ${min}.`;
      } else if (values.length > max) {
        errorMessage = `Selecione no máximo ${max}.`;
      } else if (step.allowOther) {
        exigirDetalheDeOutro(values.includes("outro"), detail);
      }
      break;
    }
    case "situation": {
      const values: Record<string, string> = {};
      for (const field of step.fields) {
        const value = String(formData.get(field.key) ?? "").trim();
        values[field.key] = value;
      }
      answers = deepSet(answers, step.path, values);

      for (const field of step.fields) {
        const value = values[field.key];
        if (!value) {
          errorMessage = "Preencha todos os campos desta situação.";
          break;
        }
        if (field.minChars && value.length < field.minChars) {
          errorMessage = `"${field.label}" precisa ter pelo menos ${field.minChars} caracteres.`;
          break;
        }
        if (field.maxChars && value.length > field.maxChars) {
          errorMessage = `"${field.label}" pode ter no máximo ${field.maxChars} caracteres.`;
          break;
        }
        const problema = problemaNoTexto(value, field.minChars);
        if (problema) {
          errorMessage = `Em "${field.label}": ${problema}`;
          break;
        }
      }
      if (
        !errorMessage &&
        values.acao &&
        (GENERIC_ACAO_ANSWERS.includes(normalize(values.acao)) || acaoSemSubstancia(values.acao))
      ) {
        errorMessage = "Descreva sua contribuição específica — o que exatamente você fez, decidiu ou mudou.";
      }
      if (!errorMessage && step.rejectIfSameAs) {
        const other = deepGet(currentAnswers, step.rejectIfSameAs) as Record<string, string> | undefined;
        if (other) {
          // Nunca usar Object.values aqui: o JSONB do Postgres reordena as
          // chaves do objeto (por tamanho, depois alfabética) ao serializar
          // de volta, então a ordem de "other" (vindo do banco) não bate
          // com a ordem de inserção de "values" (montado agora) mesmo
          // quando o conteúdo é idêntico — precisa concatenar pela mesma
          // ordem fixa de campos dos dois lados.
          const fieldKeys = step.fields.map((f) => f.key);
          const otherText = normalize(fieldKeys.map((k) => other[k] ?? "").join(" "));
          const thisText = normalize(fieldKeys.map((k) => values[k] ?? "").join(" "));
          if (otherText && otherText === thisText) {
            errorMessage = "Essa situação está praticamente idêntica à anterior — conte algo diferente.";
          }
        }
      }
      break;
    }
    case "matrix": {
      const values: Record<string, string> = {};
      for (const row of step.rows) {
        const value = String(formData.get(row.value) ?? "");
        values[row.value] = value;
        if (!value && !errorMessage) {
          errorMessage = "Responda todas as condições.";
        }
      }
      answers = deepSet(answers, step.path, values);
      break;
    }
  }

  await db.diagnostic.update({
    where: { id: diagnostic.id },
    data: {
      ...(intention ? { intention } : {}),
      answers: answers as Prisma.InputJsonValue,
    },
  });

  if (errorMessage) {
    redirect(`/diagnostico/${slug}?${revisao ? "revisao=1&" : ""}error=${encodeURIComponent(errorMessage)}`);
  }

  if (revisao) redirect("/diagnostico/concluido");

  const next = getNextSlug(slug, bloco);
  if (next) {
    redirect(`/diagnostico/${next}`);
  }

  // Terminou o Bloco B: segue para gerar as opções da criação livre.
  if (bloco === "B") redirect("/diagnostico/aprofundado");

  await db.diagnostic.update({ where: { id: diagnostic.id }, data: { status: "CONCLUIDO" } });
  redirect("/diagnostico/concluido");
}
