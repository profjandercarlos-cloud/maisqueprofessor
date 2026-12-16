import { AREAS_VALORES, CAPACIDADES_VALORES, DIFICULDADES, DISTANCIAS, FAMILIAS } from "@/lib/ideias/ficha";

// Rótulos legíveis das opções do diagnóstico, para a IA saber o que cada valor significa.
const CAPACIDADES_ROTULOS: Record<(typeof CAPACIDADES_VALORES)[number], string> = {
  investigar: "investigar, analisar e perceber padrões",
  organizar: "organizar informações, rotinas e conhecimento",
  explicar: "explicar ideias com clareza",
  escrever: "escrever, narrar e construir argumentos",
  pesquisar: "pesquisar, observar e experimentar",
  orientar: "orientar pessoas e oferecer direção",
  vinculos: "criar vínculos, acolher e perceber necessidades",
  resolver: "resolver problemas e melhorar processos",
  planejar: "planejar e acompanhar projetos",
  liderar: "liderar e mobilizar grupos",
  improvisar: "improvisar e adaptar rapidamente",
  numeros: "trabalhar com números e dados",
  tecnologia: "usar tecnologia para construir soluções",
  criar_visual: "criar visualmente ou produzir com as mãos",
  negociar: "negociar, comparar alternativas e tomar decisões",
};

const AREAS_ROTULOS: Record<(typeof AREAS_VALORES)[number], string> = {
  negocios: "negócios, administração e empreendedorismo",
  tecnologia: "tecnologia, automação e inteligência artificial",
  dados: "dados, pesquisa e inteligência",
  gestao: "gestão de produtos e projetos",
  processos: "processos e operações",
  marketing: "marketing, comunicação e vendas",
  escrita: "escrita, conteúdo e produção editorial",
  design: "design, criação visual e experiência do usuário",
  financas: "finanças e organização de negócios",
  relacoes_humanas: "relações humanas, atendimento e experiência do cliente",
  inclusao: "inclusão e acessibilidade",
  cultura: "cultura, eventos e produção criativa",
  ciencias_qualidade: "ciências, qualidade, ambiente e atividades técnicas",
};

export const FICHA_SYSTEM_PROMPT = `Você classifica ideias de negócio para um app que ajuda PROFESSORES a começar uma atividade própria fora da sala de aula.
Para cada ideia, preencha uma ficha de compatibilidade. A ficha NÃO é lida pelo professor: ela serve para um sistema casar a ideia com o perfil de cada pessoa. Por isso precisa ser objetiva, consistente e conservadora.

REGRAS GERAIS
- Baseie-se SOMENTE nos dados da ideia fornecidos. Não invente fatos nem números.
- Na dúvida entre dois níveis, escolha o MAIS EXIGENTE (é pior indicar uma ideia difícil como fácil do que o contrário).
- Pense em um professor que NUNCA teve negócio, com pouco dinheiro e pouco tempo livre.
- "Primeiro serviço" é o piloto pequeno descrito nos dados. Investimento e horas por semana do INÍCIO se referem a esse piloto, NÃO ao cenário de 5 anos.

CAMPOS
- familia: uma de ${FAMILIAS.map((f) => `${f.value} (${f.label})`).join("; ")}.
- clienteTipico: quem normalmente paga (empresas, escolas_instituicoes, pessoas_familias ou misto).
- formatoEntrega: remoto, presencial ou hibrido, conforme o primeiro serviço.
- capacidades: de 2 a 5 valores entre os abaixo, as que MAIS pesam para entregar o serviço:
${CAPACIDADES_VALORES.map((v) => `  · ${v}: ${CAPACIDADES_ROTULOS[v]}`).join("\n")}
- areasParaAprender: de 1 a 3 valores entre os abaixo, as áreas que a pessoa precisaria dominar ou aprender:
${AREAS_VALORES.map((v) => `  · ${v}: ${AREAS_ROTULOS[v]}`).join("\n")}
- exigeVender: o quanto o dono precisa prospectar e vender ativamente (baixa, media, alta).
- exigeAparecer: o quanto precisa se expor publicamente (vídeo, redes, palestras, apresentação) (baixa, media, alta).
- barreiraTecnica: o quanto exige conhecimento técnico específico (ferramentas, programação, estatística, segurança) (baixa, media, alta).
- investimentoInicial: o mínimo para entregar o primeiro serviço: SEM_INVESTIMENTO, ATE_300, DE_300_A_1000 ou ACIMA_DE_1000.
- horasSemanaInicio: {minimo, maximo} de horas por semana realistas para o piloto (números de 1 a 60, minimo <= maximo).
- exigeOutroIdioma: true só se o serviço depende de fluência em outro idioma.
- distanciaDaEducacao: ${DISTANCIAS.map((d) => d.value).join(", ")} (o quão perto o trabalho está do mundo da educação).
- dificuldadeParaIniciante: ${DIFICULDADES.map((d) => d.value).join(", ")}.
- especialidadesRelacionadas: até 4 especialidades profissionais que poderiam ajudar a pessoa a executar esta ideia (ex.: "design gráfico", "contabilidade", "marketing digital"), em termos curtos. Pode ser lista vazia.
- comoGanha: de 1 a 2 valores, a forma principal primeiro, de como o negócio recebe dinheiro: projeto (trabalho fechado, com começo e fim), mensalidade (cliente paga todo mês por serviço continuado ou assinatura), turmas (cobra de alunos ou equipes por curso, oficina ou matrícula), produto (vende material, ferramenta ou modelo pronto), comissao (ganha percentual ou taxa por intermediar ou indicar), evento (ingressos, inscrições, estandes ou patrocínio). Use o segundo só se os dados mostrarem uma segunda fonte de receita distinta.
- perfilCompacto: 1 a 2 frases (até 300 caracteres), em português simples, dizendo o que é o negócio, para quem e como começa. Sem jargão, sem promessa de ganho.

Responda apenas com o JSON pedido.`;
