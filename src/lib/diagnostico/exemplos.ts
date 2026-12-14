// Exemplos de resposta das perguntas abertas em que mais se foge do que foi pedido. Cada um mostra
// uma resposta que ajuda e uma que atrapalha, com o motivo. Os assuntos são de propósito variados
// e comuns (festa, planilha, vendas de doce) para o exemplo mostrar o FORMATO e não induzir o tema:
// a pessoa deve contar a própria história.
export type ExemploDeResposta = { bom: string; fraco: string; porque: string };

export const EXEMPLOS_DE_RESPOSTA: Record<string, ExemploDeResposta> = {
  "ajuda-procurada": {
    bom: "Colegas me pedem planilhas de controle (notas, estoque da cantina, rifa da festa) e meu primo me pede para revisar currículo e carta de apresentação. Eu sento com a pessoa, entendo o que ela precisa e entrego a planilha ou o texto pronto.",
    fraco: "As pessoas me procuram porque sou paciente e gosto de ajudar.",
    porque: "Descreve uma qualidade. Falta o que pedem e o que você faz por elas.",
  },
  "experiencias-alem-docencia": {
    bom: "Em 2019 vendi doces por encomenda: eu calculava o preço, combinava a entrega e atendia os clientes pelo WhatsApp. Hoje sou voluntária numa ONG e monto a escala dos outros voluntários.",
    fraco: "Faço cursos online e assisto vídeos sobre empreender.",
    porque: "Cursos e vídeos mostram interesse, não experiência. Conte o que você fez de fato.",
  },
  "situacao-real-1": {
    bom: "Situação: na feira de ciências, os grupos chegaram sem saber onde montar os estandes e a fila de entrada travou.\nO que fiz e o resultado: desenhei a planta do pátio, numerei os espaços, sorteei os lugares e deixei um responsável em cada entrada. Com isso, a montagem terminou meia hora antes do horário e a direção pediu o mesmo modelo para o próximo evento.",
    fraco: "Situação: tinha muita coisa para fazer.\nO que fiz e o resultado: ajudei a organizar e dei apoio à equipe. Com isso, ficou tudo melhor.",
    porque: "Não diz o que aconteceu, o que VOCÊ fez, nem o que mudou de concreto.",
  },
  "meta-financeira-mensal": {
    bom: "Entre R$ 4.000 e R$ 6.000 por mês, líquidos.",
    fraco: "O que Deus quiser / Muito dinheiro.",
    porque: "Informe um valor ou uma faixa em reais, por mês, já descontados custos e impostos.",
  },
  "publicos-acessiveis": {
    bom: "Conheço donos de pequenos comércios do meu bairro, pais de alunos que trabalham em escritórios e cinco colegas que hoje atuam em RH.",
    fraco: "Todo mundo.",
    porque: 'Não dá para saber quem. Se não houver ninguém, escreva "nenhum público específico", que é uma resposta válida.',
  },
};
