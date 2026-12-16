import PDFDocument from "pdfkit";
import { NextResponse } from "next/server";
import { join } from "node:path";
import { db } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { formatDate } from "@/lib/format-date";
import { formatDiagnosticInput } from "@/lib/ai-engine/format-diagnostic-input";
import { OBSTACLE_LABELS } from "@/lib/orientacao/biblioteca";
import { REPORT_SECTIONS, type Relatorio } from "@/lib/plano/relatorio";
import { INVESTIMENTO_LABELS } from "@/lib/plano/investimento-labels";
import { METAS, NOMES_DAS_METAS, acoesDaMeta, lerCampos, lerRegistros, lerTrilha } from "@/lib/plano/metas";
import { ANTI_PROCRASTINACAO_ITENS } from "@/lib/anti-procrastinacao/itens";
import { nomeDaCategoria } from "@/lib/dicas/categorias";
import { dataParaDia } from "@/lib/presenca/dias";

const MANROPE_PATH = join(process.cwd(), "src/assets/fonts/Manrope-ExtraBold.woff");

const PETROL = "#1b3a3a";
const INK = "#24302e";
const INK_MUTED = "#6b6b63";

const TASK_STATUS_LABEL: Record<string, string> = {
  PENDENTE: "não iniciada",
  COMPLETO: "completa",
  PARCIAL: "parcial",
};

const PLAN_STATUS_LABEL: Record<string, string> = {
  ATIVO: "ativo",
  PAUSADO: "pausado",
  CONGELADO: "congelado",
};

// Exportação de dados (LGPD, direito de portabilidade) — em PDF pra ser
// legível de fato, não um JSON cru. Traz o diagnóstico, os planos gerados
// e o progresso semana a semana registrado em cada um.
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "não autenticado" }, { status: 401 });
  }

  const dbUser = await db.user.findUnique({
    where: { id: user.id },
    include: {
      diagnostics: {
        orderBy: { createdAt: "asc" },
        include: { rounds: { orderBy: { roundNumber: "asc" }, include: { possibilities: true } } },
      },
      plans: {
        orderBy: { createdAt: "asc" },
        include: {
          possibility: true,
          acoes: { orderBy: { sequencia: "asc" }, include: { itens: { orderBy: { sequencia: "asc" } } } },
          weeks: {
            orderBy: { weekNumber: "asc" },
            include: {
              tasks: { orderBy: { sequencia: "asc" } },
              checkin: { include: { guidance: true } },
              journalEntry: true,
            },
          },
        },
      },
    },
  });

  if (!dbUser) {
    return NextResponse.json({ error: "usuário não encontrado" }, { status: 404 });
  }

  // Lista de presença, caderno de dicas e as respostas da antiprocrastinação antiga (a página
  // saiu do produto, mas os dados continuam sendo da pessoa).
  const [presencas, reacoesDeDicas, respostasAntigas] = await Promise.all([
    db.presenca.findMany({ where: { userId: user.id }, select: { dia: true }, orderBy: { dia: "asc" } }),
    db.dicaReacao.findMany({ where: { userId: user.id }, include: { dica: true }, orderBy: { updatedAt: "asc" } }),
    db.antiProcrastinacaoResposta.findMany({
      where: { plan: { userId: user.id } },
      include: { plan: { select: { possibility: { select: { titulo: true } } } } },
      orderBy: { updatedAt: "asc" },
    }),
  ]);

  const doc = new PDFDocument({ size: "A4", margins: { top: 60, bottom: 60, left: 60, right: 60 } });
  const chunks: Buffer[] = [];
  doc.on("data", (chunk: Buffer) => chunks.push(chunk));
  const finished = new Promise<Buffer>((resolve) => doc.on("end", () => resolve(Buffer.concat(chunks))));

  const h1 = (text: string) => {
    doc.moveDown(0.6).fontSize(19).font("Helvetica-Bold").fillColor(PETROL).text(text);
  };
  const h2 = (text: string) => {
    doc.moveDown(1).fontSize(13.5).font("Helvetica-Bold").fillColor(PETROL).text(text);
  };
  const h3 = (text: string) => {
    doc.moveDown(0.5).fontSize(11).font("Helvetica-Bold").fillColor(INK).text(text);
  };
  const body = (text: string) => {
    doc.moveDown(0.15).fontSize(10).font("Helvetica").fillColor(INK).text(text, { lineGap: 2.5 });
  };
  const meta = (text: string) => {
    doc.moveDown(0.15).fontSize(9).font("Helvetica-Oblique").fillColor(INK_MUTED).text(text);
  };
  const rule = () => {
    doc.moveDown(0.8);
    const y = doc.y;
    doc
      .strokeColor("#d8d4c8")
      .lineWidth(0.5)
      .moveTo(doc.page.margins.left, y)
      .lineTo(doc.page.width - doc.page.margins.right, y)
      .stroke();
    doc.moveDown(0.8);
  };

  // Capa — monograma RAS (mesmo desenho de src/components/app-logo-mark.tsx:
  // quadrado navy, "RAS" com o "A" em teal, barra laranja embaixo), desenhado
  // com texto/formas nativas do pdfkit, não uma imagem embutida, pra não
  // depender de buscar um asset externo durante a geração do PDF.
  const markSize = 28;
  const markX = doc.page.margins.left;
  const markY = doc.y;
  doc.roundedRect(markX, markY, markSize, markSize, markSize * 0.22).fill("#081828");
  doc.save();
  doc.translate(markX, markY);
  const monogramFontSize = markSize * 0.32;
  doc.font(MANROPE_PATH).fontSize(monogramFontSize);
  const monogramWidth = doc.widthOfString("RAS");
  const monogramX = (markSize - monogramWidth) / 2;
  const monogramY = (markSize - monogramFontSize) / 2;
  doc.fillColor("white").text("R", monogramX, monogramY, { continued: true, lineBreak: false });
  doc.fillColor("#13B8B1").text("A", { continued: true, lineBreak: false });
  doc.fillColor("white").text("S", { lineBreak: false });
  const barHeight = markSize * 0.029;
  doc
    .roundedRect(markSize * 0.246, markSize * 0.678, markSize * 0.508, barHeight, barHeight / 2)
    .fill("#F36F3D");
  doc.restore();

  doc
    .fontSize(22)
    .font("Helvetica-Bold")
    .fillColor(PETROL)
    .text("Renda Além da Sala", markX + markSize + 10, markY + 3);
  doc.x = doc.page.margins.left;
  doc.y = markY + markSize + 6;

  doc.fontSize(9).font("Helvetica").fillColor(INK_MUTED).text("uma solução Mais Que Professor");
  doc.fontSize(13).font("Helvetica").fillColor(INK_MUTED).text("Seus dados");
  doc.moveDown(1.2);
  doc.fontSize(11).font("Helvetica").fillColor(INK).text(`Nome: ${dbUser.name}`);
  doc.text(`E-mail: ${dbUser.email}`);
  doc.text(`Exportado em: ${formatDate(new Date(), { day: "2-digit", month: "long", year: "numeric" })}`);
  rule();

  // Diagnóstico
  h1("Diagnóstico");
  if (dbUser.diagnostics.length === 0) {
    body("Nenhum diagnóstico respondido ainda.");
  }
  for (const diagnostic of dbUser.diagnostics) {
    h2(`Respondido em ${formatDate(diagnostic.createdAt, { day: "2-digit", month: "long", year: "numeric" })}`);
    if (diagnostic.status !== "CONCLUIDO") meta("Diagnóstico incompleto (em andamento).");
    body(formatDiagnosticInput(diagnostic, "AB"));

    for (const round of diagnostic.rounds) {
      h3(
        round.roundNumber === 1
          ? "Ideias de negócio geradas"
          : `Ideias de negócio geradas — rodada de ajuste ${round.roundNumber - 1}`,
      );
      if (round.feedbackText) meta(`Seu feedback pro conjunto anterior: "${round.feedbackText}"`);
      for (const p of round.possibilities) {
        const statusLabel =
          p.status === "APROVADA" ? " (escolhida — virou plano)" : p.status === "REJEITADA" ? " (não escolhida)" : "";
        body(`• ${p.titulo}${statusLabel}`);
      }
    }
  }

  // Planos
  for (const plan of dbUser.plans) {
    doc.addPage();
    h1(plan.possibility.titulo);
    meta(
      `Status: ${PLAN_STATUS_LABEL[plan.status] ?? plan.status} · Iniciado em ${formatDate(plan.activatedAt, { day: "2-digit", month: "long", year: "numeric" })}${plan.tempoDisponivelHoras > 0 ? ` · ${plan.tempoDisponivelHoras}h/semana declaradas` : ""}`,
    );
    rule();

    // Plano em três metas (formato atual): cada ação do caminho, com o que a pessoa registrou.
    // Os planos do formato antigo (por semanas) seguem no trecho mais abaixo.
    if (plan.acoes.some((a) => a.meta)) {
      const trilha = lerTrilha(plan.trilha);
      for (const metaDoPlano of METAS) {
        h2(`Meta ${metaDoPlano}: ${NOMES_DAS_METAS[metaDoPlano]}`);
        for (const acao of acoesDaMeta(plan.acoes, trilha, metaDoPlano)) {
          if (doc.page.height - doc.page.margins.bottom - doc.y < 150) doc.addPage();
          const statusAcao =
            acao.status === "CONCLUIDA" ? "concluída" : acao.status === "EM_ANDAMENTO" ? "em andamento" : "a fazer";
          h3(`${acao.nome} (${statusAcao})`);
          body(acao.objetivo);
          meta(`Concluída quando: ${acao.escopoMinimo}`);
          const registros = lerRegistros(acao.registros);
          for (const campo of lerCampos(acao.campos)) {
            if (registros[campo.id]?.trim()) body(`${campo.rotulo}: ${registros[campo.id]}`);
          }
        }
      }
      continue;
    }

    h2("Relatório");
    const relatorio = plan.relatorio as unknown as Relatorio;
    for (const section of REPORT_SECTIONS) {
      h3(section.label);
      body(relatorio[section.key]);
    }

    // Planos gerados antes desses campos existirem não têm essa parte do
    // relatório salva — omite o bloco em vez de quebrar a exportação.
    if (relatorio.hipotese_de_teste) {
      h3("Seu experimento");
      body(`Hipótese: ${relatorio.hipotese_de_teste}`);
      body(`Entregas finais: ${relatorio.entregas_finais.join("; ")}`);
      body(
        `Carga total: ${plan.duracaoSemanas} semanas · ${plan.horasNucleoSemana}h por semana · ${plan.duracaoSemanas * plan.horasNucleoSemana}h no total`,
      );
      body(`Investimento máximo: ${INVESTIMENTO_LABELS[plan.investimentoFaixa]}`);
      body(`O experimento termina quando: ${relatorio.condicao_de_termino}`);
    }

    h2(`Execução — ${plan.duracaoSemanas} semanas`);
    for (const week of plan.weeks) {
      // Evita o cabeçalho da semana (número + meta) ficar sozinho no fim de
      // uma página, com as tarefas escorrendo pra próxima — força quebra de
      // página cedo quando sobra pouco espaço, em vez de deixar o pdfkit
      // quebrar no meio do bloco por conta própria. Não garante que toda a
      // semana caiba inteira numa única página (uma semana muito longa ainda
      // pode continuar na seguinte), só evita o caso mais comum e mais feio.
      const espacoRestante = doc.page.height - doc.page.margins.bottom - doc.y;
      if (espacoRestante < 170) doc.addPage();

      h3(`Semana ${week.weekNumber} — ${week.meta}`);
      meta(
        `Data prevista: ${formatDate(week.scheduledDate, { day: "2-digit", month: "short", year: "numeric" })} · ${week.status === "CONCLUIDA" ? "concluída" : "pendente"}`,
      );
      for (const task of week.tasks) {
        body(`• ${task.texto} (${task.horasEstimadas}h — ${TASK_STATUS_LABEL[task.status] ?? task.status})`);
        if (task.status === "PARCIAL" && task.notaParcial) meta(`  O que faltou: ${task.notaParcial}`);
      }
      if (week.dificuldadesAntecipadas) meta(`Costuma travar em: ${week.dificuldadesAntecipadas}`);

      if (week.checkin) {
        body(`Check-in — obstáculo relatado: ${OBSTACLE_LABELS[week.checkin.obstacleCategory]}`);
        if (week.checkin.freeText) body(`Contexto registrado: ${week.checkin.freeText}`);
        if (week.checkin.guidance) meta(`Orientação recebida: ${week.checkin.guidance.personalizedText}`);
      }
      if (week.journalEntry) body(`Diário desta semana: ${week.journalEntry.text}`);
    }
  }

  if (presencas.length > 0) {
    rule();
    h1("Lista de presença");
    body(`${presencas.length} ${presencas.length === 1 ? "dia" : "dias"} em que você marcou presença.`);
    const porMes = new Map<string, string[]>();
    for (const pr of presencas) {
      const dia = dataParaDia(pr.dia);
      porMes.set(dia.slice(0, 7), [...(porMes.get(dia.slice(0, 7)) ?? []), dia.slice(8)]);
    }
    for (const [mes, dias] of porMes) {
      const [ano, m] = mes.split("-");
      meta(`${m}/${ano}: dias ${dias.join(", ")}`);
    }
  }

  if (reacoesDeDicas.length > 0) {
    const ROTULO: Record<string, string> = { GUARDADA: "guardada", JA_FACO: "já faço isso", NAO_E_PARA_MIM: "não é para mim" };
    h2("Dicas e suas respostas");
    for (const r of reacoesDeDicas) {
      h3(`${r.dica.titulo} (${nomeDaCategoria(r.dica.categoria)}): ${ROTULO[r.tipo] ?? r.tipo}`);
      if (r.nota) body(`Sua anotação: ${r.nota}`);
    }
  }

  if (respostasAntigas.length > 0) {
    h2("Antiprocrastinação (respostas antigas)");
    for (const r of respostasAntigas) {
      const item = ANTI_PROCRASTINACAO_ITENS.find((i) => i.key === r.itemKey);
      h3(`${item?.titulo ?? r.itemKey} — ${r.plan.possibility.titulo}`);
      body(r.resposta);
    }
  }

  doc.end();
  const buffer = await finished;

  return new NextResponse(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="mais-que-professor-meus-dados.pdf"`,
    },
  });
}
