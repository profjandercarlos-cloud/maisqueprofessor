// Conteúdo transcrito de Questionario_Descoberta_Unificado_MaisQueProfessor.docx
// — não alterar a redação das perguntas/opções sem revisar o documento fonte.
//
// Questionário único de 23 perguntas: casa a pessoa com 5 ideias do catálogo e adapta o plano.
// O produto trata só de criação de negócio: não há pergunta de rota nem trilhas de carreira.

import type { StepOption, WizardStep } from "@/lib/wizard/step-types";
import { deepGet } from "@/lib/wizard/deep-set";

export type { WizardStep as DiagnosticStep };

export const CAPACIDADES: StepOption[] = [
  { value: "investigar", label: "Investigar, analisar e perceber padrões" },
  { value: "organizar", label: "Organizar informações, rotinas e conhecimento" },
  { value: "explicar", label: "Explicar ideias com clareza" },
  { value: "escrever", label: "Escrever, narrar e construir argumentos" },
  { value: "pesquisar", label: "Pesquisar, observar e experimentar" },
  { value: "orientar", label: "Orientar pessoas e oferecer direção" },
  { value: "vinculos", label: "Criar vínculos, acolher e perceber necessidades" },
  { value: "resolver", label: "Resolver problemas e melhorar processos" },
  { value: "planejar", label: "Planejar e acompanhar projetos" },
  { value: "liderar", label: "Liderar e mobilizar grupos" },
  { value: "improvisar", label: "Improvisar e adaptar rapidamente" },
  { value: "numeros", label: "Trabalhar com números e dados" },
  { value: "tecnologia", label: "Usar tecnologia para construir soluções" },
  { value: "criar_visual", label: "Criar visualmente ou produzir com as mãos" },
  { value: "negociar", label: "Negociar, comparar alternativas e tomar decisões" },
  { value: "outro", label: "Outra" },
];

const SITUATION_FIELDS_1 = [
  { key: "situacao", label: "O que estava acontecendo?", minChars: 50, maxChars: 500 },
  { key: "acao", label: "O que você fez, decidiu, organizou ou criou, e qual foi o resultado?", minChars: 100, maxChars: 1200 },
];

export const SHARED_STEPS: WizardStep[] = [
  // ===== Bloco A — Direção da busca =====
  {
    slug: "distancia-educacao",
    block: 1,
    type: "single-select",
    question: "Quão perto ou longe da educação você quer que as ideias de negócio estejam?",
    options: [
      { value: "completamente_fora", label: "Quero ideias de negócio completamente fora da educação." },
      { value: "ensinar_outro_ambiente", label: "Quero continuar ensinando, mas fora da escola: em empresas, oficinas, mentorias ou aulas particulares." },
      { value: "proximas_fora_sala", label: "Aceito áreas próximas da educação, mas sem ser eu a ensinar." },
      { value: "dentro_e_fora", label: "Aceito ideias de negócio dentro e fora da educação." },
      { value: "evidencias_decidem", label: "Ainda não sei; prefiro deixar as evidências decidirem." },
    ],
    path: ["blocoA", "distanciaEducacao"],
  },
  {
    slug: "mudancas-prioritarias",
    block: 1,
    type: "multi-select",
    question: "O que você mais deseja mudar na sua vida profissional?",
    helper: "Escolha até três prioridades.",
    options: [
      { value: "crescimento", label: "Ter maior possibilidade de crescimento." },
      { value: "remoto", label: "Trabalhar de onde eu quiser ou ter mais possibilidade de trabalho remoto." },
      { value: "autonomia", label: "Ter mais autonomia." },
      { value: "rotina_dinamica", label: "Ter uma rotina mais dinâmica." },
      { value: "estabilidade", label: "Ter mais estabilidade e previsibilidade." },
      { value: "trabalhar_com_pessoas", label: "Trabalhar mais com outras pessoas." },
      { value: "atividade_pratica", label: "Fazer uma atividade mais prática ou manual." },
      { value: "significado", label: "Encontrar mais significado e conexão no trabalho." },
      { value: "construir_algo_meu", label: "Construir algo meu." },
      { value: "outro", label: "Outro" },
    ],
    minSelect: 1,
    maxSelect: 3,
    allowOther: true,
    path: ["blocoA", "mudancasPrioritarias"],
  },

  // ===== Bloco B — Evidências reais =====
  {
    slug: "ajuda-procurada",
    block: 2,
    type: "textarea",
    question: "Fora da obrigação de dar aulas, para que tipo de ajuda as pessoas costumam procurar você?",
    helper: "Pense em colegas, familiares, amigos, organizações, negócios ou projetos. Diga o que pedem e o que você costuma fazer.",
    minChars: 80,
    maxChars: 900,
    path: ["blocoB", "ajudaProcurada"],
  },
  {
    slug: "experiencias-alem-docencia",
    block: 2,
    type: "textarea",
    question: "Que experiências você já teve além da docência?",
    helper: "Podem ser trabalhos anteriores, negócio próprio, voluntariado, projeto pessoal, atividade comunitária, produção de conteúdo, hobby com resultado concreto ou colaboração em negócio de outra pessoa.",
    minChars: 40,
    maxChars: 1200,
    allowSkipWithCheckbox: "Não tive experiências relevantes além da docência",
    path: ["blocoB", "experienciasAlemDocencia"],
  },
  {
    slug: "situacao-real-1",
    block: 2,
    type: "situation",
    question: "Conte uma situação real em que você resolveu um problema ou melhorou alguma coisa.",
    fields: SITUATION_FIELDS_1,
    path: ["blocoB", "situacaoReal1"],
  },
  {
    slug: "capacidades-selecionadas",
    block: 2,
    type: "multi-select",
    question: "Quais destas capacidades você reconhece nas situações que contou?",
    helper: "Escolha no máximo oito. A seleção ajuda a organizar a leitura, mas os exemplos concretos continuam tendo mais peso.",
    options: CAPACIDADES,
    minSelect: 3,
    maxSelect: 8,
    allowOther: true,
    path: ["blocoB", "capacidadesSelecionadas"],
  },

  // ===== Bloco C — Interesses e mobilização =====
  {
    slug: "areas-para-aprender",
    block: 3,
    type: "multi-select",
    question: "Em quais áreas você aceitaria estudar ou desenvolver novas competências?",
    helper: "Escolha até quatro, as que mais te animam.",
    options: [
      { value: "organizar_gerir", label: "Organizar e gerir: projetos, processos, rotinas e finanças." },
      { value: "vender_divulgar", label: "Vender e divulgar: marketing, vendas e redes sociais." },
      { value: "cuidar_pessoas", label: "Cuidar de pessoas: relacionamento, atendimento e inclusão." },
      { value: "tecnologia", label: "Tecnologia: automação, inteligência artificial, sites e sistemas." },
      { value: "dados", label: "Dados e pesquisa: analisar informações para apoiar decisões." },
      { value: "conteudo_design", label: "Criar conteúdo: escrita, design, vídeo e materiais." },
      { value: "eventos_cultura", label: "Eventos, cultura e comunidades." },
      { value: "outro", label: "Outra" },
    ],
    minSelect: 1,
    maxSelect: 4,
    allowOther: true,
    path: ["blocoC", "areasParaAprender"],
  },

  // ===== Bloco D — Futuro profissional =====
  {
    slug: "formatos-aceitos",
    block: 4,
    type: "multi-select",
    question: "Quais formas de trabalho você aceitaria considerar?",
    helper: "Escolha até seis.",
    options: [
      { value: "autonomo", label: "Trabalho autônomo." },
      { value: "projeto", label: "Prestação de serviços por projeto." },
      { value: "consultoria", label: "Consultoria ou serviço especializado." },
      { value: "produto_proprio", label: "Produto próprio físico ou digital." },
      { value: "negocio_proprio", label: "Negócio próprio." },
      { value: "conteudo", label: "Conteúdo, publicação ou assinatura." },
      { value: "ferramenta_digital", label: "Ferramenta digital ou software." },
      { value: "presencial", label: "Trabalho presencial." },
      { value: "hibrido", label: "Trabalho híbrido." },
      { value: "remoto", label: "Trabalho remoto." },
    ],
    minSelect: 1,
    maxSelect: 6,
    path: ["blocoD", "formatosAceitos"],
  },
  {
    slug: "preferencias-estruturais",
    block: 4,
    type: "matrix",
    question: "O que você não quer que faça parte da sua próxima vida profissional?",
    helper:
      'Classifique apenas preferências duradouras. Condições temporárias, como falta de tempo ou dinheiro hoje, serão tratadas depois. Leia cada linha como "eu não quero isso": "Não me incomoda" quer dizer que pode fazer parte, e "Não aceito" tira essa condição das possibilidades.',
    rows: [
      { value: "exposicaoPublica", label: "Exposição pública frequente." },
      { value: "vendas", label: "Vendas e prospecção ativa." },
      { value: "rendaVariavel", label: "Renda predominantemente variável." },
      { value: "trabalhoSentado", label: "Trabalho predominantemente sentado." },
      { value: "atividadeFisica", label: "Atividade predominantemente física." },
      { value: "horarioNoturnoFimSemana", label: "Trabalho frequente à noite ou aos finais de semana." },
      { value: "deslocamentos", label: "Deslocamentos ou viagens frequentes." },
      { value: "gestaoEquipesGrandes", label: "Gestão de equipes grandes." },
    ],
    levels: [
      { value: "nao_incomoda", label: "Não me incomoda" },
      { value: "prefiro_evitar", label: "Prefiro evitar" },
      { value: "nao_aceito", label: "Não aceito" },
    ],
    path: ["blocoD", "preferenciasEstruturais"],
  },
];

// ===== Bloco E — formas de criar valor (antes condicional da rota "criação de valor") =====
// O produto só trata de criação de negócio: não existe mais a pergunta de rota nem as trilhas de
// carreira e de exploração.
export const CRIACAO_STEPS: WizardStep[] = [
    {
      slug: "criacao-modelos-receita",
      block: 5,
      type: "multi-select",
      question: "Existe alguma forma de ganhar dinheiro que você prefere evitar?",
      helper: "Marque só o que você realmente não quer. Se aceita qualquer uma, marque a última.",
      options: [
        { value: "por_hora", label: "Cobrar por hora trabalhada" },
        { value: "por_trabalho_fechado", label: "Receber por trabalho fechado, sem renda garantida no mês seguinte" },
        { value: "mensalidade", label: "Ter clientes com mensalidade, com compromisso todo mês" },
        { value: "venda_de_produtos", label: "Vender produtos ou materiais prontos" },
        { value: "comissao_indicacao", label: "Ganhar por comissão ou indicação" },
        { value: "nenhuma", label: "Nenhuma: aceito qualquer forma" },
      ],
      minSelect: 1,
      // Caminho novo de propósito: a pergunta antiga guardava o que a pessoa ACEITAVA.
      path: ["blocoRota", "formasDeReceitaEvitadas"],
    },
];

// ===== Bloco F — viabilidade econômica (Parte A5 do prompt V3) =====
// Sem essas respostas, o gerador ainda funciona (Parte A5 já prevê isso),
// mas não pode quantificar caminho até a meta nem classificar a
// convergência comercial da 5ª como "forte".
export const ECONOMIC_STEPS: WizardStep[] = [
  {
    slug: "meta-financeira-mensal",
    block: 6,
    type: "textarea",
    question: "Qual valor mensal líquido faria uma nova atividade profissional valer a pena para você?",
    helper: "Pode responder com um valor livre ou uma faixa (ex.: \"entre R$ 4.000 e R$ 6.000\"). Se preferir não informar agora, deixe em branco.",
    optional: true,
    maxChars: 200,
    path: ["blocoEconomico", "metaFinanceiraMensal"],
  },
  {
    slug: "publicos-acessiveis",
    block: 6,
    type: "textarea",
    question: "Com quais tipos de pessoas, profissionais, empresas ou setores você consegue conversar ou possui contato hoje?",
    helper: "Se não houver nenhum público específico ao qual você já tenha acesso, escreva \"nenhum público específico\" — essa é uma resposta válida.",
    maxChars: 400,
    path: ["blocoEconomico", "publicosAcessiveis"],
  },
];

// ===== Bloco G — condições práticas (perguntas novas, usadas para casar o negócio com a pessoa) =====
// Os valores de "investimento-inicial" são os mesmos de OrcamentoFaixa (e da ficha do catálogo).
export const PRATICAS_STEPS: WizardStep[] = [
  {
    slug: "disciplina-etapa",
    block: 7,
    type: "textarea",
    question: "Em qual disciplina e etapa de ensino você atua ou já atuou?",
    helper: "Ex.: Matemática no ensino médio; alfabetização no fundamental I; inglês em curso livre.",
    minChars: 5,
    maxChars: 200,
    path: ["blocoPraticas", "disciplinaEtapa"],
  },
  {
    slug: "horas-por-semana",
    block: 7,
    type: "single-select",
    question: "Quantas horas por semana você consegue dedicar a uma nova atividade, de forma realista?",
    helper: "Pense na sua rotina de hoje, não na ideal.",
    options: [
      { value: "ate_3", label: "Até 3 horas" },
      { value: "de_4_a_6", label: "De 4 a 6 horas" },
      { value: "de_7_a_10", label: "De 7 a 10 horas" },
      { value: "de_11_a_15", label: "De 11 a 15 horas" },
      { value: "mais_de_15", label: "Mais de 15 horas" },
    ],
    path: ["blocoPraticas", "horasPorSemana"],
  },
  {
    slug: "investimento-inicial",
    block: 7,
    type: "single-select",
    question: "Quanto você tem disponível para investir para começar, se realmente for necessário?",
    helper: "O plano não precisa gastar esse valor. Ele apenas não poderá ultrapassar o limite escolhido.",
    options: [
      { value: "SEM_INVESTIMENTO", label: "Prefiro não investir nada por enquanto." },
      { value: "ATE_300", label: "Até R$300 no total." },
      { value: "DE_300_A_1000", label: "Entre R$300 e R$1.000 no total." },
      { value: "ACIMA_DE_1000", label: "Acima de R$1.000 no total." },
    ],
    path: ["blocoPraticas", "investimento"],
  },
  {
    slug: "ferramentas-digitais",
    block: 7,
    type: "multi-select",
    question: "Quais destas ferramentas digitais você já usa com segurança?",
    helper: "Marque todas que se aplicam. Se nenhuma, marque a última opção.",
    options: [
      { value: "planilhas", label: "Planilhas e documentos" },
      { value: "video_audio", label: "Edição de vídeo ou áudio" },
      { value: "design", label: "Criação de peças visuais (ex.: Canva)" },
      { value: "site_pagina", label: "Criação de site ou página" },
      { value: "ia", label: "Ferramentas de inteligência artificial" },
      { value: "redes_sociais", label: "Redes sociais para divulgar trabalho" },
      { value: "outro", label: "Outra" },
      { value: "nenhuma", label: "Nenhuma destas" },
    ],
    minSelect: 1,
    allowOther: true,
    path: ["blocoPraticas", "ferramentasDigitais"],
  },
  {
    slug: "idiomas",
    block: 7,
    type: "single-select",
    question: "Você usa outro idioma, além do português, com segurança no trabalho?",
    options: [
      { value: "so_portugues", label: "Só português" },
      { value: "ingles", label: "Inglês" },
      { value: "espanhol", label: "Espanhol" },
      { value: "ingles_espanhol", label: "Inglês e espanhol" },
      { value: "outro", label: "Outro idioma" },
    ],
    allowOther: true,
    path: ["blocoPraticas", "idiomas"],
  },
  {
    slug: "cidade-presencial",
    block: 7,
    type: "single-select",
    question: "Onde você mora e como aceita atender os clientes?",
    helper: "Isso evita indicar ideias de negócio que dependem de estar presente onde você não está.",
    options: [
      { value: "grande_presencial", label: "Capital ou região metropolitana, e aceito atender pessoalmente" },
      { value: "grande_online", label: "Capital ou região metropolitana, mas prefiro atender só online" },
      { value: "pequena_presencial", label: "Cidade média ou pequena, e aceito atender pessoalmente na região" },
      { value: "pequena_online", label: "Cidade média ou pequena, e prefiro atender só online" },
    ],
    path: ["blocoPraticas", "cidadePresencial"],
  },
  {
    slug: "ja-cobrou",
    block: 7,
    type: "single-select",
    question: "Você já cobrou por algum serviço ou produto?",
    helper: "Qualquer experiência vale: aula particular, trabalho como autônomo, venda de material.",
    options: [
      { value: "nunca", label: "Nunca cobrei" },
      { value: "pouco_pessoas", label: "Cobrei uma ou outra vez, de pessoas" },
      { value: "pouco_empresas", label: "Cobrei uma ou outra vez, de empresas ou escolas" },
      { value: "regular_pessoas", label: "Cobro regularmente, de pessoas" },
      { value: "regular_empresas", label: "Cobro regularmente, de empresas ou escolas" },
    ],
    path: ["blocoPraticas", "jaCobrou"],
  },
  {
    slug: "primeiros-clientes",
    block: 7,
    type: "multi-select",
    question: "Como você imagina conseguir seus primeiros clientes?",
    helper: "Escolha até duas. Os valores combinam com a forma como cada ideia costuma chegar ao primeiro cliente.",
    options: [
      { value: "conhecidos", label: "Por pessoas que já conheço (colegas, famílias, ex-alunos)" },
      { value: "escolas", label: "Por escolas e instituições com as quais já tenho contato" },
      { value: "redes", label: "Divulgando meu trabalho nas redes sociais ou em conteúdos" },
      { value: "empresas", label: "Procurando empresas diretamente, com mensagens e propostas" },
      { value: "plataformas", label: "Por plataformas que já reúnem clientes (sites de serviços, marketplaces)" },
      { value: "parcerias", label: "Por parcerias com profissionais ou negócios que já têm clientes" },
      { value: "nao_sei", label: "Ainda não sei" },
    ],
    minSelect: 1,
    maxSelect: 2,
    path: ["blocoPraticas", "primeirosClientes"],
  },
];

// ===== Quem atender, o que entregar e o ritmo =====
// Três perguntas de marcar que casam a pessoa com o cliente, a forma de entrega e o ritmo das ideias. "Outro" abre
// um campo curto. Os caminhos ficaram em "blocoRefino" para continuar lendo respostas já dadas.
export const PERFIL_STEPS: WizardStep[] = [
  {
    slug: "publico-desejado",
    block: 3,
    type: "multi-select",
    question: "Quem você mais gostaria de atender?",
    helper: "Escolha até dois.",
    options: [
      { value: "escolas_professores", label: "Escolas, cursos e professores" },
      { value: "alunos_familias", label: "Alunos e famílias" },
      { value: "pequenos_negocios", label: "Pequenos negócios" },
      { value: "empresas_maiores", label: "Empresas maiores" },
      { value: "autonomos", label: "Profissionais autônomos" },
      { value: "social_publico", label: "Organizações sociais e setor público" },
      { value: "outro", label: "Outro" },
    ],
    minSelect: 1,
    maxSelect: 2,
    allowOther: true,
    path: ["blocoRefino", "publico"],
  },
  {
    slug: "entrega-preferida",
    block: 5,
    type: "multi-select",
    question: "O que você prefere entregar ao cliente?",
    helper: "Escolha até duas.",
    options: [
      { value: "fazer_servico", label: "Fazer um serviço para ele" },
      { value: "ensinar_orientar", label: "Ensinar ou orientar para que ele faça" },
      { value: "material_pronto", label: "Vender um material pronto, feito uma vez e vendido várias" },
      { value: "ferramenta_digital", label: "Criar uma ferramenta digital" },
      { value: "conteudo", label: "Produzir conteúdo" },
      { value: "intermediar", label: "Aproximar quem precisa de quem oferece" },
      { value: "outro", label: "Outro" },
    ],
    minSelect: 1,
    maxSelect: 2,
    allowOther: true,
    path: ["blocoRefino", "entrega"],
  },
  {
    slug: "prioridade-agora",
    block: 5,
    type: "single-select",
    question: "O que é mais importante para você agora?",
    options: [
      { value: "comecar_rapido", label: "Começar rápido e gastar pouco, mesmo ganhando menos" },
      { value: "crescer_mais", label: "Demorar mais para começar, com chance de crescer mais" },
      { value: "meio_termo", label: "Um meio-termo" },
    ],
    path: ["blocoRefino", "prioridade"],
  },
];

// ===== O questionário =====
// 23 perguntas, na ordem em que a pessoa responde. Cada uma casa com algo no banco de ideias ou orienta a
// IA que escolhe e personaliza (ver docs na auditoria das perguntas).
const TODAS: WizardStep[] = [...SHARED_STEPS, ...CRIACAO_STEPS, ...PRATICAS_STEPS, ...ECONOMIC_STEPS, ...PERFIL_STEPS];
const PORSLUG = new Map(TODAS.map((st) => [st.slug, st]));

const SLUGS = [
  "disciplina-etapa",
  "distancia-educacao",
  "mudancas-prioritarias",
  "ajuda-procurada",
  "experiencias-alem-docencia",
  "situacao-real-1",
  "capacidades-selecionadas",
  "areas-para-aprender",
  "publico-desejado",
  "formatos-aceitos",
  "entrega-preferida",
  "preferencias-estruturais",
  "criacao-modelos-receita",
  "prioridade-agora",
  "horas-por-semana",
  "investimento-inicial",
  "ferramentas-digitais",
  "idiomas",
  "cidade-presencial",
  "ja-cobrou",
  "primeiros-clientes",
  "meta-financeira-mensal",
  "publicos-acessiveis",
];

export const PRIMEIRA_PERGUNTA = SLUGS[0];

const PERGUNTAS: WizardStep[] = SLUGS.map((slug) => {
  const st = PORSLUG.get(slug);
  if (!st) throw new Error(`Pergunta do diagnóstico inexistente: ${slug}`);
  return st;
});

// Garante que toda pergunta definida acima está na lista (e uma vez só).
{
  const orfas = TODAS.filter((st) => !SLUGS.includes(st.slug)).map((st) => st.slug);
  if (orfas.length > 0 || new Set(SLUGS).size !== SLUGS.length) {
    throw new Error(`Perguntas fora da lista (ou repetidas): ${orfas.join(", ")}`);
  }
}

export function getSteps(): WizardStep[] {
  return PERGUNTAS;
}

export function getStepBySlug(slug: string) {
  return PORSLUG.get(slug);
}

export function ehPergunta(slug: string): boolean {
  return SLUGS.includes(slug);
}

export function getStepIndex(slug: string) {
  return PERGUNTAS.findIndex((st) => st.slug === slug);
}

export function getNextSlug(slug: string): string | null {
  const idx = getStepIndex(slug);
  return idx === -1 || idx === PERGUNTAS.length - 1 ? null : PERGUNTAS[idx + 1].slug;
}

export function getPrevSlug(slug: string): string | null {
  const idx = getStepIndex(slug);
  return idx <= 0 ? null : PERGUNTAS[idx - 1].slug;
}

export function getTotalSteps(): number {
  return PERGUNTAS.length;
}

// Acha a primeira pergunta ainda não respondida, para retomar de onde parou.
// Devolve "concluido" quando tudo está respondido.
export function getResumeSlug(answers: Record<string, unknown> | null | undefined): string {
  for (const step of PERGUNTAS) {
    if (step.type === "intention") continue;
    const value = deepGet(answers, step.path);
    const isEmpty =
      value === undefined ||
      value === "" ||
      (Array.isArray(value) && value.length === 0) ||
      (step.type === "situation" &&
        (!value || step.fields.some((f) => !(value as Record<string, string>)[f.key])));
    const isOptional = "optional" in step && step.optional;
    if (!isOptional && isEmpty) return step.slug;
  }
  return "concluido";
}
