// Descrição das áreas do produto que ficam trancadas na conta gratuita —
// usada pela página /area-bloqueada e pelo menu (cadeado). A chave é o href
// do item de menu.
export const AREAS_TRANCADAS: Record<string, { titulo: string; descricao: string }> = {
  "/": {
    titulo: "Painel",
    descricao: "O seu painel do dia a dia: o plano ativo, a sua próxima ação, o quanto você já avançou e em que ponto da jornada você está.",
  },
  "/diagnostico/respostas": {
    titulo: "Meu diagnóstico",
    descricao: "As respostas do seu diagnóstico, para reler a qualquer momento o que você contou sobre você.",
  },
  "/diagnostico/concluido": {
    titulo: "Negócios feitos para você",
    descricao:
      "O questionário que identifica quais caminhos combinam melhor com o seu perfil, e os negócios personalizados pensados para o seu caso.",
  },
  "/planos": {
    titulo: "Criar minha renda",
    descricao: "O passo a passo para transformar o negócio que você escolher em renda: ações essenciais, na ordem certa e com checklist. Você pode começar até 5 negócios, um em execução por vez.",
  },
  "/lista-de-presenca": {
    titulo: "Lista de presença",
    descricao:
      "Marque presença todo dia para se comprometer com o seu plano, acompanhe os seus dias em um calendário e guarde as dicas que fazem sentido para você.",
  },
};

export const ROTAS_TRANCADAS = Object.keys(AREAS_TRANCADAS);
