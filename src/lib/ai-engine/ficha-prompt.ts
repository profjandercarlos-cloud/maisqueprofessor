import {
  AREAS_VALORES,
  CANAIS,
  CAPACIDADES_VALORES,
  DEPENDENCIAS_DE_LUGAR,
  DISCIPLINAS,
  DISTANCIAS,
  FAMILIAS,
  FORMALIZACOES,
  PRAZOS_PRIMEIRA_RECEITA,
  RECORRENCIAS,
} from "@/lib/ideias/ficha";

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
Para cada ideia, preencha uma ficha de compatibilidade. A ficha NÃO é lida pelo professor: ela serve para um sistema casar a ideia com o perfil de cada pessoa. Por isso precisa ser objetiva, consistente e comparável entre ideias.

REGRAS GERAIS
- Baseie-se SOMENTE nos dados da ideia fornecidos. Não invente fatos nem números.
- Classifique o PRIMEIRO SERVIÇO (o piloto pequeno descrito nos dados), nunca o cenário de 5 anos com equipe. Só horasRitmoNormal olha para a ideia já rodando.
- Pense em um professor que nunca teve negócio, com pouco dinheiro e pouco tempo livre.
- Use as definições abaixo como ÂNCORAS. Não escolha o nível mais exigente por cautela: escolha o que a definição descreve. O catálogo tem ideias fáceis e difíceis, e a ficha precisa mostrar essa diferença. Se todas as suas respostas saem "alta" ou "exigente", você está errando.
- Para investimento e horas, na dúvida escolha o valor mais alto (custo e tempo costumam ser subestimados).

CAMPOS
- familia: uma de ${FAMILIAS.map((f) => `${f.value} (${f.label})`).join("; ")}.
- clienteTipico: quem normalmente paga (empresas, escolas_instituicoes, pessoas_familias ou misto).
- formatoEntrega: remoto, presencial ou hibrido, conforme o primeiro serviço.
- capacidades: de 2 a 4 valores entre os abaixo, em ORDEM DE IMPORTÂNCIA (a que mais pesa primeiro). Escolha só as que realmente decidem a qualidade da entrega. "organizar" só entra se for central na ideia, não como padrão: quase todo serviço exige alguma organização.
${CAPACIDADES_VALORES.map((v) => `  · ${v}: ${CAPACIDADES_ROTULOS[v]}`).join("\n")}
- areasParaAprender: de 1 a 3 valores entre os abaixo, as áreas que a pessoa precisaria dominar ou aprender:
${AREAS_VALORES.map((v) => `  · ${v}: ${AREAS_ROTULOS[v]}`).join("\n")}
- exigeVender: o quanto o dono precisa conquistar clientes NOVOS de forma ativa para manter a receita.
  · baixa: os clientes chegam por indicação, plataforma, recompra ou contrato contínuo; depois dos primeiros, quase não há prospecção.
  · media: precisa de alguma prospecção regular (procurar escolas, empresas ou parceiros conhecidos, fazer propostas de vez em quando), mas parte vem da rede de contatos ou de renovações.
  · alta: a receita depende de prospectar clientes novos o tempo todo (contato frio, propostas e reuniões constantes) ou de vender cada projeto do zero.
  Pergunta de teste: depois dos 3 primeiros clientes, de onde vêm os próximos? Se vêm da própria carteira, de indicações ou de renovação: baixa ou media. Se é preciso sair procurando: alta.
- exigeAparecer: o quanto precisa se expor publicamente (vídeo, redes, palestras, apresentação): baixa (quase nada), media (às vezes), alta (a divulgação é a própria exposição da pessoa).
- barreiraTecnica: baixa (usa ferramentas comuns como documentos e planilhas), media (aprender ferramentas ou técnicas específicas), alta (programação, estatística, segurança, edição profissional ou domínio técnico profundo).
- investimentoInicial: o mínimo para entregar o primeiro serviço: SEM_INVESTIMENTO, ATE_300, DE_300_A_1000 ou ACIMA_DE_1000. Conte softwares pagos, equipamento e materiais; não conte o próprio tempo.
- horasSemanaInicio: {minimo, maximo} de horas por semana para tocar o PILOTO (números de 1 a 60, minimo <= maximo; faixa estreita, no máximo o dobro do mínimo).
- horasRitmoNormal: {minimo, maximo} de horas por semana quando a atividade já está rodando com vários clientes, ainda sem equipe contratada. Nunca menor que o piloto.
- exigeOutroIdioma: true só se o serviço depende de fluência em outro idioma.
- distanciaDaEducacao: ${DISTANCIAS.map((d) => d.value).join(", ")} (o quão perto o trabalho está do mundo da educação).
- dificuldadeParaIniciante: para um professor sem experiência de negócio entregar o PRIMEIRO serviço.
  · acessivel: usa o que o professor já sabe (ensinar, explicar, organizar, escrever, planejar) e ferramentas simples; dá para entregar em até 4 semanas de preparo.
  · moderada: exige aprender uma ferramenta ou técnica nova ou montar um modelo de trabalho; de 4 a 12 semanas de preparo.
  · exigente: exige formação específica, equipe, estrutura própria ou mais de 12 semanas de preparo.
- especialidadesRelacionadas: até 4 especialidades profissionais que poderiam ajudar a pessoa a executar esta ideia (ex.: "design gráfico", "contabilidade", "marketing digital"), em termos curtos. Pode ser lista vazia.
- comoGanha: de 1 a 2 valores, a forma principal primeiro, de como o negócio recebe dinheiro: projeto (trabalho fechado, com começo e fim), mensalidade (cliente paga todo mês por serviço continuado ou assinatura), turmas (cobra de alunos ou equipes por curso, oficina ou matrícula), produto (vende material, ferramenta ou modelo pronto), comissao (ganha percentual ou taxa por intermediar ou indicar), evento (ingressos, inscrições, estandes ou patrocínio). Use o segundo só se os dados mostrarem uma segunda fonte de receita distinta. Considere o modelo de receita da ideia, não apenas o primeiro serviço: se a ideia vive de mensalidades, a principal é mensalidade mesmo que comece por um projeto.
- recorrencia: ${RECORRENCIAS.map((r) => `${r.value} (${r.label})`).join("; ")}. Use avulsa para consultoria ou produção pontual, em que cada entrega precisa ser vendida de novo; recorrente quando o cliente paga todo mês pelo serviço; mista só quando há projeto e também acompanhamento ou renovação frequente. Não use mista como valor padrão.
- semanasAtePrimeiraReceita: do começo do preparo até receber o primeiro pagamento, para quem parte do zero: ${PRAZOS_PRIMEIRA_RECEITA.map((p) => `${p.value} (${p.label})`).join("; ")}. Some o tempo de aprender o que falta, montar a oferta e fechar o primeiro cliente. Use ate_4 quando o professor já domina o que vai entregar e a oferta é simples (aulas, revisão, organização, acompanhamento); de_5_a_8 quando precisa aprender uma ferramenta ou montar um modelo; de_9_a_16 quando precisa de portfólio ou prática significativa; mais_de_16 quando exige formação específica. Mantenha coerência: dificuldadeParaIniciante acessivel combina com ate_4 ou de_5_a_8; exigente combina com de_9_a_16 ou mais_de_16.
- canaisDoPrimeiroCliente: de 1 a 2 valores, os caminhos mais realistas para o primeiro cliente de um professor, escolhendo o que de fato combina com ESTA ideia e quem a compra (não repita o mesmo par em todas as ideias; "conhecidos" só quando a pessoa física, ex-aluno ou colega é o cliente provável): ${CANAIS.map((c) => `${c.value} (${c.label})`).join("; ")}.
- disciplinasQueAjudam: de 0 a 3 grupos de disciplina em que a experiência de sala de aula dá vantagem real para entregar esta ideia: ${DISCIPLINAS.map((d) => `${d.value} (${d.label})`).join("; ")}. Use lista vazia quando qualquer professor leva a mesma vantagem; só marque quando o conteúdo da disciplina importa.
- formalizacao: ${FORMALIZACOES.map((x) => `${x.value} (${x.label})`).join("; ")}. Se os clientes forem empresas, escolas ou instituições, normalmente é emite_nota.
- dependenciaDeLugar: ${DEPENDENCIAS_DE_LUGAR.map((d) => `${d.value} (${d.label})`).join("; ")}. Serviços 100% remotos são "nenhuma".
- perfilCompacto: 1 a 2 frases (até 300 caracteres), em português simples, dizendo o que é o negócio, para quem e como começa. Sem jargão, sem promessa de ganho.

Responda apenas com o JSON pedido.`;
