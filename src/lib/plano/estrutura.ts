// A estrutura fixa do plano em três metas. Aqui fica só o que vale para qualquer negócio (registrar,
// separar fato de suposição, avaliar e decidir). O que muda de um negócio para outro (com quem falar,
// o que perguntar, o que mostrar e o que entregar) a IA escreve e entra pelo parâmetro `n`.
// Nenhum preço, custo ou valor é sugerido: quem ensina essa conta é a aula 2.4 do Primeiro Movimento.
import type { Campo, Caminho, Meta } from "./metas";

export type TextosDoNegocio = {
  publico: { quem_abordar: string; quem_usa_e_quem_paga: string; onde_encontrar: string };
  meta1: { pergunta: string; suposicao: string; perguntas_da_conversa: string[]; convite: string };
  proposta: { o_que_oferecer: string; o_que_informar: string[]; mensagem_exemplo: string };
  piloto: { entrega: string; como_testar: string; o_que_observar: string };
  abordagem: { outras_formas: string[] };
  duvidas_provaveis: string[];
};

export type AcaoGerada = {
  meta: Meta;
  caminho: Caminho | null;
  nome: string;
  fazer: string;
  como: string[];
  descobre: string;
  pronto: string;
  aula: string;
  campos: Campo[];
};

const texto = (id: string, rotulo: string, extra: Partial<Campo> = {}): Campo => ({ id, rotulo, tipo: "texto", ...extra });
const longo = (id: string, rotulo: string, extra: Partial<Campo> = {}): Campo => ({ id, rotulo, tipo: "longo", ...extra });
const opcao = (id: string, rotulo: string, opcoes: NonNullable<Campo["opcoes"]>, extra: Partial<Campo> = {}): Campo => ({
  id,
  rotulo,
  tipo: "opcao",
  opcoes,
  ...extra,
});

const AGUARDANDO = {
  rotulo: "Aguardando resposta, ainda dentro do prazo",
  impede: "Enquanto a resposta está pendente, a ação fica aberta. Conclua quando a resposta chegar ou o prazo de espera acabar.",
};

// Como terminou uma proposta ou uma nova abordagem.
const RESPOSTAS = [
  { rotulo: "Houve acordo" },
  { rotulo: "Interesse, sem acordo ainda" },
  { rotulo: "Pediu mais informação" },
  { rotulo: "Recusou" },
  { rotulo: "Sem resposta ao fim do prazo de espera" },
  AGUARDANDO,
];

const ESPERA =
  "Combine com você quantos dias vai esperar e conte a partir do último envio. Uma semana costuma servir.";

// As seis perguntas, a classificação e a decisão: iguais no fim das três metas.
function avaliacao(meta: Meta, caminho: Caminho | null = null, extras: Campo[] = []): AcaoGerada {
  return {
    meta,
    caminho,
    nome: "Avaliar e decidir",
    fazer: "Responda com base no que você registrou, separando o que aconteceu do que você supõe.",
    como: [
      "Para ligar uma tentativa à outra, complete: \"Observei ____. Isso permite concluir ____, enquanto ____ continua incerto. Por isso, minha próxima ação será ____ para investigar ____.\"",
      "Exemplo fictício: \"Observei que duas encomendas tiveram o prazo anotado errado. Isso permite concluir que a conferência de prazos falha, enquanto continua incerto se a pessoa pagaria por ajuda. Por isso, vou apresentar uma proposta pequena para investigar o interesse.\"",
      "Uma tentativa pode estar concluída e ainda trazer informação insuficiente sobre o negócio.",
    ],
    descobre: "O que os registros permitem concluir e o que ainda não se sabe.",
    pronto: "As perguntas, a classificação, a decisão e a data estiverem preenchidas.",
    aula: "3.3 e 3.4",
    campos: [
      longo("pretendia", "O que eu pretendia descobrir?"),
      longo("fiz", "O que fiz, com quem, quando e em que condições?"),
      longo("aconteceu", "O que aconteceu, segundo os registros?"),
      opcao("cumpri", "Cumpri o que estava combinado nesta meta?", [
        { rotulo: "Sim" },
        { rotulo: "Ainda não", impede: "Volte às ações da meta e termine o que falta antes de encerrar a avaliação." },
      ]),
      opcao("classificacao", "Sobre o que eu acreditava, a informação é:", [
        { rotulo: "Apoio" },
        { rotulo: "Sinal contrário" },
        { rotulo: "Informação insuficiente" },
      ]),
      longo("incerto", "Qual fato justifica isso, e o que continua incerto?"),
      opcao("decisao", "Minha decisão", [
        { rotulo: "Continuar" },
        { rotulo: "Modificar um elemento" },
        { rotulo: "Coletar mais informação" },
        { rotulo: "Interromper esta ideia de negócio" },
      ]),
      longo("proxima", "Qual será a próxima ação, e por quê?"),
      { id: "data", rotulo: "Data da próxima ação", tipo: "data" },
      ...extras,
    ],
  };
}

function conversa(n: TextosDoNegocio, meta: Meta, caminho: Caminho | null, nova: boolean): AcaoGerada {
  return {
    meta,
    caminho,
    nome: nova ? "Convidar outra pessoa e conversar" : "Convidar e conversar",
    fazer: nova
      ? "Convide outra pessoa, ou a mesma por outro caminho, e conduza a conversa sobre o que já aconteceu."
      : "Envie o convite a um contato por vez e conduza a conversa sobre o que já aconteceu.",
    como: [
      `Modelo de convite: "${n.meta1.convite}"`,
      "Peça relatos de casos recentes. Não pergunte \"você compraria?\".",
      "Se ninguém aceitar, a tentativa vale com 3 convites a pessoas diferentes, depois de esperar 7 dias a partir do último.",
      "Anote apelidos e fatos. Não registre telefone, documento ou outros dados pessoais de ninguém.",
    ],
    descobre: n.meta1.pergunta,
    pronto: "1 conversa estiver registrada, ou 3 convites ficarem sem aceite 7 dias depois do último.",
    aula: "2.1",
    campos: [
      longo("convites", "Convites enviados (data, canal e resposta de cada um)"),
      opcao("situacao", "Situação", [
        { rotulo: "Conversa realizada" },
        { rotulo: "3 convites sem aceite, 7 dias depois do último" },
        AGUARDANDO,
      ]),
      longo("disse", "O que a pessoa contou, com as palavras dela", {
        opcional: true,
        ajuda: "Deixe em branco se não houve conversa.",
      }),
    ],
  };
}

function escreverProposta(n: TextosDoNegocio, meta: Meta, caminho: Caminho): AcaoGerada {
  return {
    meta,
    caminho,
    nome: "Escrever a proposta",
    fazer: n.proposta.o_que_oferecer,
    como: [
      `Informe na proposta: ${n.proposta.o_que_informar.join("; ")}.`,
      "Calcule o seu preço como na aula 2.4, com os seus gastos e as suas horas.",
      `Quem usa e quem paga: ${n.publico.quem_usa_e_quem_paga}`,
    ],
    descobre: "Se você consegue explicar a entrega com clareza.",
    pronto: "A proposta e o preço que você definiu estiverem escritos.",
    aula: "2.3, 2.4 e 2.5",
    campos: [
      longo("proposta", "Texto da proposta"),
      texto("preco", "Preço que você definiu e o que ainda falta confirmar"),
    ],
  };
}

function apresentarProposta(n: TextosDoNegocio, meta: Meta, caminho: Caminho): AcaoGerada {
  return {
    meta,
    caminho,
    nome: "Apresentar a proposta",
    fazer: "Apresente a proposta a uma pessoa adequada, sem insistir se ela recusar.",
    como: [
      `Exemplo de mensagem: "${n.proposta.mensagem_exemplo}"`,
      ESPERA,
      "Uma proposta sem resposta conta como apresentada. Sozinha, ela não mostra falta de interesse, preço alto ou negócio inviável.",
    ],
    descobre: "Como a pessoa reage à proposta.",
    pronto: "A proposta for apresentada e a resposta (ou a falta dela, ao fim do prazo) estiver anotada.",
    aula: "3.2",
    campos: [
      texto("quem", "A quem apresentou (apelido) e quando"),
      opcao("resposta", "Resposta", RESPOSTAS),
      longo("detalhe", "O que a pessoa disse, inclusive o motivo de uma recusa", { opcional: true }),
    ],
  };
}

export function acoesDoPlano(n: TextosDoNegocio): AcaoGerada[] {
  return [
    // ===== Meta 1 =====
    {
      meta: 1,
      caminho: null,
      nome: "Escolher com quem conversar",
      fazer: `Liste pessoas que você conhece ou pode conhecer por indicação: ${n.publico.quem_abordar}`,
      como: [`Onde encontrar: ${n.publico.onde_encontrar}`, `Quem usa e quem paga: ${n.publico.quem_usa_e_quem_paga}`],
      descobre: "Quem você consegue alcançar de fato.",
      pronto: "Os 3 contatos estiverem anotados, com o caminho para chegar a cada um.",
      aula: "3.1",
      campos: [
        texto("contato1", "Contato 1 (apelido e como chegar)"),
        texto("contato2", "Contato 2 (apelido e como chegar)"),
        texto("contato3", "Contato 3 (apelido e como chegar)"),
      ],
    },
    {
      meta: 1,
      caminho: null,
      nome: "Preparar as perguntas",
      fazer: "Ajuste as quatro perguntas para o seu jeito de falar. Elas tratam do que já aconteceu.",
      como: ["Perguntas sobre fatos trazem informação; perguntas sobre a sua ideia costumam trazer só elogios."],
      descobre: "Se você vai ouvir fatos ou só opiniões.",
      pronto: "As 4 perguntas estiverem escritas.",
      aula: "2.1",
      campos: [0, 1, 2, 3].map((i) =>
        longo(`pergunta${i + 1}`, `Pergunta ${i + 1}`, { inicial: n.meta1.perguntas_da_conversa[i] ?? "" }),
      ),
    },
    conversa(n, 1, null, false),
    avaliacao(1),

    // ===== Meta 2 =====
    {
      meta: 2,
      caminho: null,
      nome: "Escolher o ajuste",
      fazer: "Diga o que vai mudar e qual registro da meta 1 justifica essa mudança.",
      como: ["Mude um elemento por vez: público, abordagem, proposta, entrega ou a pergunta a investigar."],
      descobre: "Se o que você vai mudar tem base em um fato.",
      pronto: "A mudança e o motivo estiverem escritos.",
      aula: "3.4",
      campos: [
        longo("mudanca", "O que vai mudar"),
        longo("motivo", "Qual registro da meta 1 justifica"),
        longo("acredito", "O que acredito e preciso verificar agora, em uma frase"),
      ],
    },
    escreverProposta(n, 2, "proposta"),
    apresentarProposta(n, 2, "proposta"),
    conversa(n, 2, "investigacao", true),
    avaliacao(2, null, [longo("comparacao", "O que mudou em relação à primeira tentativa?")]),

    // ===== Meta 3: piloto =====
    {
      meta: 3,
      caminho: "piloto",
      nome: "Preparar a entrega combinada",
      fazer: n.piloto.entrega,
      como: [
        "Confirme por escrito o que será entregue, o prazo, o preço, o pagamento e os limites.",
        `Como testar o uso: ${n.piloto.como_testar}`,
        "Se a entrega pedir algo que você não sabe fazer, dinheiro que não tem ou mais horas do que pode, reveja ou pare.",
      ],
      descobre: "Se a entrega cabe no seu tempo e no que você sabe fazer.",
      pronto: "As condições, as etapas e o que será observado estiverem escritos.",
      aula: "3.5",
      campos: [
        longo("condicoes", "Condições confirmadas com a pessoa"),
        longo("etapas", "Etapas e tempo de cada uma"),
        texto("observar", "O que vou observar durante o uso", { inicial: n.piloto.o_que_observar }),
      ],
    },
    {
      meta: 3,
      caminho: "piloto",
      nome: "Entregar e observar o uso",
      fazer: "Entregue o combinado e acompanhe a aplicação pelo tempo ou pela quantidade que definiu.",
      como: [
        "O resultado não precisa ter melhorado para a ação estar concluída. Precisa ter sido aplicado, ou tentado, e registrado.",
        "Se quase não houve uso, registre que a entrega foi feita e que o resultado ainda não dá para avaliar.",
      ],
      descobre: "O que funciona e o que falta quando a entrega é usada.",
      pronto: "A entrega, o uso observado e o comentário da pessoa (ou a falta dele) estiverem registrados.",
      aula: "3.5",
      campos: [
        longo("entregue", "O que foi entregue e quando"),
        longo("observado", "O que observei no uso"),
        texto("tempo", "Tempo e gastos reais"),
        longo("retorno", "O que a pessoa comentou, ou \"não respondeu\""),
      ],
    },
    // ===== Meta 3: pedido de informação =====
    {
      meta: 3,
      caminho: "esclarecimento",
      nome: "Esclarecer a dúvida",
      fazer: "Responda à dúvida e confira se a pessoa entendeu. Não mude a proposta só porque ela perguntou.",
      como: [`Dúvidas que costumam aparecer: ${n.duvidas_provaveis.join("; ")}.`, ESPERA],
      descobre: "Se faltava clareza ou se há outro impedimento.",
      pronto: "A dúvida, a sua resposta e a reação da pessoa estiverem registradas.",
      aula: "3.2",
      campos: [
        longo("duvida", "O que a pessoa quis saber"),
        longo("explicacao", "O que respondi"),
        opcao("resposta", "Depois do esclarecimento", RESPOSTAS),
      ],
    },
    // ===== Meta 3: recusa =====
    {
      meta: 3,
      caminho: "revisao",
      nome: "Analisar a recusa",
      fazer: "Registre o motivo, se a pessoa disse, e avalie se há base para ajustar a oferta, o público ou a abordagem.",
      como: ["Sem motivo informado, não presuma que foi o preço. Procurar outro perfil também é um ajuste."],
      descobre: "Se a recusa aponta algo concreto para mudar.",
      pronto: "O motivo (ou a falta dele) e o que vai mudar estiverem escritos.",
      aula: "3.4",
      campos: [
        longo("motivo", "Motivo informado, ou \"não informado\""),
        longo("mudanca", "O que vai mudar e por quê"),
      ],
    },
    { ...apresentarProposta(n, 3, "revisao"), nome: "Apresentar a nova versão" },
    // ===== Meta 3: sem resposta =====
    {
      meta: 3,
      caminho: "abordagem",
      nome: "Mudar a forma de chegar",
      fazer: "Escolha um ajuste no canal, na mensagem ou no contato. Trate como algo a investigar.",
      como: [`Outras formas de chegar: ${n.abordagem.outras_formas.join("; ")}.`],
      descobre: "Se a falta de resposta tinha a ver com o caminho usado.",
      pronto: "O ajuste e o motivo estiverem escritos.",
      aula: "3.1",
      campos: [longo("ajuste", "O que vai mudar e por quê")],
    },
    {
      meta: 3,
      caminho: "abordagem",
      nome: "Fazer a nova abordagem",
      fazer: "Faça a nova abordagem com 2 pessoas adequadas.",
      como: [ESPERA],
      descobre: "Se o novo caminho gera alguma resposta.",
      pronto: "As 2 abordagens e as respostas (ou a falta delas, ao fim do prazo) estiverem anotadas.",
      aula: "3.2",
      campos: [
        longo("abordagens", "A quem, quando e como"),
        opcao("resposta", "Como terminou", RESPOSTAS),
      ],
    },
    // ===== Meta 3: dificuldade descoberta só na segunda tentativa, ou ainda não descoberta =====
    escreverProposta(n, 3, "proposta"),
    apresentarProposta(n, 3, "proposta"),
    conversa(n, 3, "investigacao", true),

    avaliacao(3, null, [longo("comparacao", "Relendo as três avaliações: o que aprendi e o tempo real coube no que previ?")]),
  ];
}
