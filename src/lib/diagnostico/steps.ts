// Conteúdo transcrito de Questionario_Descoberta_Unificado_MaisQueProfessor.docx
// — não alterar a redação das perguntas/opções sem revisar o documento fonte.
//
// Estrutura: duas partes do diagnóstico (ver o fim deste arquivo).
// Bloco A (21 perguntas): o que todos respondem, para casar a pessoa com um negócio do catálogo.
// Bloco B (11 perguntas): só se ela não encontrar o que procura e for para a criação livre.
// O produto trata só de criação de negócio: não há mais pergunta de rota nem trilhas de carreira.

import type { RotaProfissional } from "@/generated/prisma/client";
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
  { key: "acao", label: "O que você fez, decidiu, organizou, criou ou mudou?", minChars: 80, maxChars: 800 },
  { key: "resultado", label: "O que mudou depois da sua ação?", minChars: 40, maxChars: 500 },
];

export const SHARED_STEPS: WizardStep[] = [
  // ===== Bloco A — Direção da busca =====
  {
    slug: "intencao",
    block: 1,
    type: "intention",
    question: "O que você deseja em relação à sala de aula neste momento?",
    options: [
      { value: "SAIR", label: "Quero construir uma saída da sala de aula." },
      { value: "COMPLEMENTAR", label: "Quero continuar na educação, mas desenvolver outra atividade." },
      { value: "NAO_SEI", label: "Ainda não sei se quero sair." },
      { value: "JA_FORA_DA_SALA", label: "Já estou fora da sala de aula e quero encontrar uma nova direção." },
    ],
  },
  {
    slug: "distancia-educacao",
    block: 1,
    type: "single-select",
    question: "Quão perto ou longe da educação você quer que as possibilidades estejam?",
    options: [
      { value: "completamente_fora", label: "Quero possibilidades completamente fora da educação." },
      { value: "ensinar_outro_ambiente", label: "Quero continuar ensinando, mas fora da escola: em empresas, oficinas, mentorias ou aulas particulares." },
      { value: "proximas_fora_sala", label: "Aceito áreas próximas da educação, mas sem ser eu a ensinar." },
      { value: "dentro_e_fora", label: "Aceito possibilidades dentro e fora da educação." },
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
    slug: "situacao-real-2",
    block: 2,
    type: "situation",
    question: "Agora conte outra situação real, diferente da anterior.",
    helper: "Prefira um contexto, tipo de problema ou público diferente. Isso ajuda a separar uma capacidade transferível de um acontecimento isolado.",
    fields: SITUATION_FIELDS_1,
    rejectIfSameAs: ["blocoB", "situacaoReal1"],
    path: ["blocoB", "situacaoReal2"],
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
  {
    slug: "contribuicao-diferenciada",
    block: 2,
    type: "textarea",
    question: "O que você costuma fazer melhor ou de maneira mais útil do que as pessoas ao seu redor?",
    helper: 'Descreva uma ação observável. Evite responder apenas com qualidades como "sou criativo" ou "sou responsável".',
    minChars: 60,
    maxChars: 700,
    path: ["blocoB", "contribuicaoDiferenciada"],
  },

  // ===== Bloco C — Interesses e mobilização =====
  {
    slug: "curiosidade-espontanea",
    block: 3,
    type: "textarea",
    question: "Sobre quais assuntos, atividades ou problemas você pesquisa espontaneamente?",
    minChars: 40,
    maxChars: 700,
    path: ["blocoC", "curiosidadeEspontanea"],
  },
  {
    slug: "problemas-mobilizadores",
    block: 3,
    type: "multi-select",
    question: "Que tipos de problema mais despertam sua vontade de resolver?",
    helper: "Escolha até cinco.",
    options: [
      { value: "situacoes_confusas", label: "Situações confusas ou difíceis de compreender." },
      { value: "decisoes_sem_info", label: "Decisões que precisam de informação." },
      { value: "processos_desorganizados", label: "Processos desorganizados ou com desperdício." },
      { value: "ideias_que_nao_chegam", label: "Ideias que não conseguem chegar às pessoas." },
      { value: "barreiras_acesso", label: "Barreiras de acesso, participação ou compreensão." },
      { value: "pessoas_precisam_desenvolver", label: "Pessoas ou equipes que precisam desenvolver capacidades." },
      { value: "produtos_servicos_ruins", label: "Produtos ou serviços que poderiam funcionar melhor." },
      { value: "problemas_administrativos", label: "Problemas administrativos, financeiros ou de organização." },
      { value: "experiencias_pouco_envolventes", label: "Experiências pouco envolventes ou pouco significativas." },
      { value: "grupos_pouco_conectados", label: "Grupos pouco conectados ou mobilizados." },
      { value: "solucao_digital", label: "Problemas que podem receber uma solução digital." },
      { value: "problemas_de_campo", label: "Problemas práticos que exigem execução de campo." },
      { value: "outro", label: "Outro" },
    ],
    minSelect: 2,
    maxSelect: 5,
    allowOther: true,
    path: ["blocoC", "problemasMobilizadores"],
  },
  {
    slug: "resultados-satisfacao",
    block: 3,
    type: "multi-select",
    question: "Que tipo de resultado faz você sentir que seu trabalho valeu a pena?",
    helper: "Escolha até quatro.",
    options: [
      { value: "fazer_compreender", label: "Fazer alguém compreender algo." },
      { value: "ajudar_decidir", label: "Ajudar alguém a tomar uma decisão." },
      { value: "colocar_em_ordem", label: "Colocar algo em ordem." },
      { value: "melhorar_processo", label: "Melhorar um processo." },
      { value: "solucao_pratica", label: "Encontrar uma solução prática." },
      { value: "criar_algo_novo", label: "Criar algo novo." },
      { value: "experiencia_memoravel", label: "Criar uma experiência agradável ou memorável." },
      { value: "ver_funcionando", label: "Ver algo que produzi funcionando." },
      { value: "autonomia_outrem", label: "Ajudar alguém a ganhar autonomia." },
      { value: "grupo_funcionar_melhor", label: "Fazer um grupo funcionar melhor." },
      { value: "ampliar_acesso", label: "Ampliar acesso, segurança ou participação." },
      { value: "outro", label: "Outro" },
    ],
    minSelect: 1,
    maxSelect: 4,
    allowOther: true,
    path: ["blocoC", "resultadosSatisfacao"],
  },
  {
    slug: "aprendizado-desejado",
    block: 3,
    type: "textarea",
    question: "Existe algo que você teria vontade de aprender se soubesse que isso poderia virar uma atividade profissional?",
    helper:
      'Cite algo específico: uma ferramenta, técnica ou área de conhecimento — não uma qualidade genérica como "gostaria de aprender mais". Não precisa ser algo que você já sabe fazer hoje, nem algo que você já pesquisa por conta própria.',
    minChars: 50,
    maxChars: 700,
    path: ["blocoC", "aprendizadoDesejado"],
  },
  {
    slug: "areas-para-aprender",
    block: 3,
    type: "multi-select",
    question: "Em quais áreas você aceitaria estudar ou desenvolver novas competências?",
    helper: "Escolha até seis.",
    options: [
      { value: "negocios", label: "Negócios, administração e empreendedorismo." },
      { value: "tecnologia", label: "Tecnologia, automação e inteligência artificial." },
      { value: "dados", label: "Dados, pesquisa e inteligência." },
      { value: "gestao", label: "Gestão de produtos e projetos." },
      { value: "processos", label: "Processos e operações." },
      { value: "marketing", label: "Marketing, comunicação e vendas." },
      { value: "escrita", label: "Escrita, conteúdo e produção editorial." },
      { value: "design", label: "Design, criação visual e experiência do usuário." },
      { value: "financas", label: "Finanças e organização de negócios." },
      { value: "relacoes_humanas", label: "Relações humanas, atendimento e experiência do cliente." },
      { value: "inclusao", label: "Inclusão e acessibilidade." },
      { value: "cultura", label: "Cultura, eventos e produção criativa." },
      { value: "ciencias_qualidade", label: "Ciências, qualidade, ambiente e atividades técnicas." },
      { value: "outro", label: "Outra" },
    ],
    minSelect: 1,
    maxSelect: 6,
    allowOther: true,
    path: ["blocoC", "areasParaAprender"],
  },
  {
    slug: "referencia-inspiradora",
    block: 3,
    type: "textarea",
    question: "Existe alguma profissão, empresa, produto, serviço ou projeto que desperte sua curiosidade? O que chama sua atenção?",
    optional: true,
    maxChars: 600,
    path: ["blocoC", "referenciaInspiradora"],
  },

  // ===== Bloco D — Futuro profissional =====
  {
    slug: "vida-profissional-desejada",
    block: 4,
    type: "textarea",
    question: "Como você gostaria que fosse sua vida profissional daqui a alguns anos?",
    helper: "Fale sobre rotina, autonomia, estabilidade, ambiente, pessoas, crescimento, tipo de atividade e resultado que gostaria de produzir.",
    minChars: 100,
    maxChars: 1200,
    path: ["blocoD", "vidaProfissionalDesejada"],
  },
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
      { value: "atendimentoConstante", label: "Atendimento constante ao público." },
      { value: "exposicaoPublica", label: "Exposição pública frequente." },
      { value: "vendas", label: "Vendas e prospecção ativa." },
      { value: "rendaVariavel", label: "Renda predominantemente variável." },
      { value: "rotinaRepetitiva", label: "Rotina muito repetitiva." },
      { value: "trabalhoSentado", label: "Trabalho predominantemente sentado." },
      { value: "atividadeFisica", label: "Atividade predominantemente física." },
      { value: "horarioNoturnoFimSemana", label: "Trabalho frequente à noite ou aos finais de semana." },
      { value: "deslocamentos", label: "Deslocamentos ou viagens frequentes." },
      { value: "horariosRigidos", label: "Horários muito rígidos e pouca autonomia." },
      { value: "trabalhoSozinho", label: "Trabalho predominantemente sozinho." },
      { value: "gestaoEquipesGrandes", label: "Gestão de equipes grandes." },
    ],
    levels: [
      { value: "nao_incomoda", label: "Não me incomoda" },
      { value: "prefiro_evitar", label: "Prefiro evitar" },
      { value: "nao_aceito", label: "Não aceito" },
    ],
    path: ["blocoD", "preferenciasEstruturais"],
  },
  {
    slug: "hipotese-imaginada",
    block: 4,
    type: "textarea",
    question: "Você já imaginou alguma profissão, área, serviço, produto ou negócio? Qual?",
    helper: "Não precisa ter certeza. Essa resposta será considerada como uma hipótese, não como destino obrigatório.",
    optional: true,
    maxChars: 500,
    path: ["blocoD", "hipoteseImaginada"],
  },
];

// ===== Bloco E — formas de criar valor (antes condicional da rota "criação de valor") =====
// O produto só trata de criação de negócio: não existe mais a pergunta de rota nem as trilhas de
// carreira e de exploração.
export const CRIACAO_STEPS: WizardStep[] = [
    {
      slug: "criacao-familias-preferidas",
      block: 5,
      type: "multi-select",
      question: "Que formas de criar valor mais despertam seu interesse?",
      helper: "Escolha até três. Você não precisa saber como fazer isso ainda.",
      options: [
        { value: "servico_especializado", label: "Serviço especializado" },
        { value: "implementacao_operacao", label: "Implementação ou operação" },
        { value: "produto_ativo", label: "Produto ou ativo replicável" },
        { value: "software_ferramenta", label: "Software ou ferramenta digital" },
        { value: "conteudo", label: "Conteúdo" },
        { value: "intermediacao_plataforma", label: "Intermediação ou plataforma" },
        { value: "ainda_nao_sei", label: "Ainda não sei" },
      ],
      maxSelect: 3,
      path: ["blocoRota", "criacaoFamiliasPreferidas"],
    },
    {
      slug: "criacao-modelos-receita",
      block: 5,
      type: "multi-select",
      question: "Que formas de ganhar dinheiro você aceitaria considerar?",
      options: [
        { value: "por_hora", label: "Por hora" },
        { value: "por_projeto", label: "Por projeto" },
        { value: "contrato_mensalidade", label: "Contrato ou mensalidade recorrente" },
        { value: "venda_produto", label: "Venda de produto" },
        { value: "assinatura", label: "Assinatura" },
        { value: "comissao_intermediacao", label: "Comissão ou intermediação" },
        { value: "remuneracao_propria_empresa", label: "Remuneração dentro de uma empresa que já possuo ou pretendo criar" },
        { value: "ainda_nao_sei", label: "Ainda não sei" },
      ],
      maxSelect: 3,
      path: ["blocoRota", "criacaoModelosReceita"],
    },
    {
      slug: "criacao-forma-construcao",
      block: 5,
      type: "single-select",
      question: "Como você imagina construir essa nova atuação?",
      options: [
        { value: "sozinho_pequeno", label: "Começar sozinho e manter uma estrutura pequena" },
        { value: "sozinho_crescer", label: "Começar sozinho e estruturar para crescer" },
        { value: "com_parceiros", label: "Construir com parceiros" },
        { value: "dentro_empresa_existente", label: "Desenvolver dentro de uma empresa ou negócio que já existe" },
        { value: "ainda_nao_sei", label: "Ainda não sei" },
      ],
      path: ["blocoRota", "criacaoFormaConstrucao"],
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
    slug: "prazo-meta-financeira",
    block: 6,
    type: "single-select",
    question: "Em quanto tempo você considera aceitável buscar esse patamar?",
    options: [
      { value: "ate_12_meses", label: "Até 12 meses" },
      { value: "entre_1_e_2_anos", label: "Entre 1 e 2 anos" },
      { value: "entre_2_e_4_anos", label: "Entre 2 e 4 anos" },
      { value: "longo_prazo", label: "Aceito construir no longo prazo" },
    ],
    path: ["blocoEconomico", "prazoMeta"],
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
    helper: "Isso evita indicar negócios que dependem de estar presente onde você não está.",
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
];

// ===== Os dois blocos do diagnóstico =====
// Bloco A: o que todos respondem (casa a pessoa com o catálogo de negócios e adapta o plano).
// Bloco B: só pedido se a pessoa não encontrar o que procura no catálogo e for para a criação livre.
const TODAS: WizardStep[] = [...SHARED_STEPS, ...CRIACAO_STEPS, ...PRATICAS_STEPS, ...ECONOMIC_STEPS];
const PORSLUG = new Map(TODAS.map((st) => [st.slug, st]));

export type BlocoDoDiagnostico = "A" | "B";

const SLUGS_BLOCO_A = [
  "intencao",
  "disciplina-etapa",
  "distancia-educacao",
  "mudancas-prioritarias",
  "ajuda-procurada",
  "experiencias-alem-docencia",
  "situacao-real-1",
  "capacidades-selecionadas",
  "areas-para-aprender",
  "formatos-aceitos",
  "preferencias-estruturais",
  "criacao-modelos-receita",
  "horas-por-semana",
  "investimento-inicial",
  "ferramentas-digitais",
  "idiomas",
  "cidade-presencial",
  "ja-cobrou",
  "meta-financeira-mensal",
  "prazo-meta-financeira",
  "publicos-acessiveis",
];

const SLUGS_BLOCO_B = [
  "situacao-real-2",
  "contribuicao-diferenciada",
  "curiosidade-espontanea",
  "problemas-mobilizadores",
  "resultados-satisfacao",
  "aprendizado-desejado",
  "referencia-inspiradora",
  "vida-profissional-desejada",
  "hipotese-imaginada",
  "criacao-familias-preferidas",
  "criacao-forma-construcao",
];

function resolver(slugs: string[]): WizardStep[] {
  return slugs.map((slug) => {
    const st = PORSLUG.get(slug);
    if (!st) throw new Error(`Pergunta do diagnóstico inexistente: ${slug}`);
    return st;
  });
}

const PERGUNTAS_A = resolver(SLUGS_BLOCO_A);
const PERGUNTAS_B = resolver(SLUGS_BLOCO_B);

// Garante que toda pergunta definida acima pertence a exatamente um bloco.
{
  const usadas = new Set([...SLUGS_BLOCO_A, ...SLUGS_BLOCO_B]);
  const orfas = TODAS.filter((st) => !usadas.has(st.slug)).map((st) => st.slug);
  if (orfas.length > 0 || usadas.size !== SLUGS_BLOCO_A.length + SLUGS_BLOCO_B.length) {
    throw new Error(`Perguntas fora dos blocos A/B (ou repetidas): ${orfas.join(", ")}`);
  }
}

export function getStepsDoBloco(bloco: BlocoDoDiagnostico): WizardStep[] {
  return bloco === "A" ? PERGUNTAS_A : PERGUNTAS_B;
}

// Todas as perguntas, A e depois B (para o texto que a IA lê e para localizar uma pergunta por slug).
// O parâmetro da rota ficou só por compatibilidade: não existe mais escolha de rota.
export function getStepsForRoute(_rota?: RotaProfissional | null): WizardStep[] {
  void _rota;
  return [...PERGUNTAS_A, ...PERGUNTAS_B];
}

export function getStepBySlug(slug: string, _rota?: RotaProfissional | null) {
  void _rota;
  return PORSLUG.get(slug);
}

export function getStepIndex(slug: string, bloco: BlocoDoDiagnostico = "A") {
  return getStepsDoBloco(bloco).findIndex((st) => st.slug === slug);
}

export function getNextSlug(slug: string, bloco: BlocoDoDiagnostico = "A"): string | null {
  const steps = getStepsDoBloco(bloco);
  const idx = steps.findIndex((st) => st.slug === slug);
  if (idx === -1 || idx === steps.length - 1) return null;
  return steps[idx + 1].slug;
}

export function getPrevSlug(slug: string, bloco: BlocoDoDiagnostico = "A"): string | null {
  const steps = getStepsDoBloco(bloco);
  const idx = steps.findIndex((st) => st.slug === slug);
  if (idx <= 0) return null;
  return steps[idx - 1].slug;
}

export function getTotalSteps(bloco: BlocoDoDiagnostico = "A"): number {
  return getStepsDoBloco(bloco).length;
}

export function blocoDaPergunta(slug: string): BlocoDoDiagnostico | null {
  if (SLUGS_BLOCO_A.includes(slug)) return "A";
  if (SLUGS_BLOCO_B.includes(slug)) return "B";
  return null;
}

// Acha a primeira pergunta ainda não respondida do bloco, para retomar de onde parou. A intenção
// (Bloco A) nasce com um valor padrão ("NAO_SEI"), então só a consideramos "não respondida" se nada
// depois dela também foi preenchido. Devolve "concluido" quando o bloco inteiro está respondido.
export function getResumeSlug(
  intention: string,
  answers: Record<string, unknown> | null | undefined,
  bloco: BlocoDoDiagnostico = "A",
): string {
  const steps = getStepsDoBloco(bloco);
  for (const step of steps) {
    if (step.type === "intention") {
      const nextStep = steps[1];
      const nextAnswered = deepGetLocal(answers, nextStep.type === "intention" ? [] : nextStep.path);
      if (intention === "NAO_SEI" && (nextAnswered === undefined || nextAnswered === "")) {
        return step.slug;
      }
      continue;
    }
    const value = deepGetLocal(answers, step.path);
    const isEmpty =
      value === undefined ||
      value === "" ||
      (Array.isArray(value) && value.length === 0) ||
      (step.type === "situation" &&
        (!value || step.fields.some((f) => !(value as Record<string, string>)[f.key])));
    const isOptional = "optional" in step && step.optional;
    if (!isOptional && isEmpty) {
      return step.slug;
    }
  }
  return "concluido";
}

function deepGetLocal(obj: Record<string, unknown> | null | undefined, path: string[]): unknown {
  return deepGet(obj, path);
}
