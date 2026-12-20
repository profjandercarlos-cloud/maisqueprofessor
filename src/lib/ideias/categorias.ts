// As categorias (áreas) das ideias de negócios para professores. cat_01 a cat_07 vêm do arquivo importado;
// cat_08 a cat_14 foram acrescentadas depois (escolas, famílias, meio ambiente, terceiro setor,
// serviços locais, artes e bem-estar, educação especial e primeira infância). Fixas, por isso ficam no código
// e não numa tabela. `curto` aparece nos chips; `descricao` é a linha que
// explica a categoria escolhida, porque os nomes não são óbvios para quem chega.
export type CategoriaIdeia = {
  id: string;
  nome: string;
  curto: string;
  descricao: string;
};

export const CATEGORIAS_IDEIAS: CategoriaIdeia[] = [
  {
    id: "cat_01",
    nome: "Ensino, formação e desenvolvimento de pessoas",
    curto: "Ensino",
    descricao:
      "Escolas e centros que ensinam pessoas e equipes: idiomas, comunicação, dados, concursos, reforço e formação de profissionais.",
  },
  {
    id: "cat_02",
    nome: "Conteúdo, design e produção editorial",
    curto: "Conteúdo e design",
    descricao:
      "Empresas que produzem materiais: apresentações, vídeos, textos, livros, design e tradução, para empresas e especialistas.",
  },
  {
    id: "cat_03",
    nome: "Marketing, vendas e relacionamento com clientes",
    curto: "Marketing e vendas",
    descricao:
      "Empresas que ajudam outras a vender e a se comunicar com clientes: anúncios, redes sociais, vendas, parcerias e relacionamento.",
  },
  {
    id: "cat_04",
    nome: "Organização, gestão e apoio operacional",
    curto: "Organização e gestão",
    descricao:
      "Empresas que assumem a organização e a rotina de outras: projetos, secretaria, finanças, documentos, compras e contratos.",
  },
  {
    id: "cat_05",
    nome: "Pesquisa, dados e apoio à decisão",
    curto: "Pesquisa e dados",
    descricao:
      "Empresas que ajudam a decidir com dados: pesquisas, estudos de viabilidade, análises de vendas, preços e fornecedores.",
  },
  {
    id: "cat_06",
    nome: "Tecnologia, automação e soluções digitais",
    curto: "Tecnologia",
    descricao:
      "Empresas que criam e mantêm soluções digitais: sites, aplicativos, automações, sistemas, suporte e segurança digital.",
  },
  {
    id: "cat_07",
    nome: "Eventos, experiências e comunidades",
    curto: "Eventos e comunidades",
    descricao:
      "Empresas que organizam encontros e experiências: eventos, congressos, feiras, comunidades, festivais e rodadas de negócios.",
  },
  {
    id: "cat_08",
    nome: "Serviços para escolas e instituições de ensino",
    curto: "Escolas",
    descricao:
      "Empresas que atendem escolas, cursos e redes de ensino: captação de alunos, avaliação, planejamento pedagógico, dados escolares, inclusão e secretaria.",
  },
  {
    id: "cat_09",
    nome: "Serviços para estudantes e famílias",
    curto: "Estudantes e famílias",
    descricao:
      "Empresas que atendem estudantes e famílias: organização de estudos, orientação de carreira, bolsas e financiamento, orçamento familiar e intercâmbio.",
  },
  {
    id: "cat_10",
    nome: "Meio ambiente, sustentabilidade e campo",
    curto: "Meio ambiente",
    descricao:
      "Serviços de sustentabilidade e de campo, sem produto físico: educação ambiental, gestão de resíduos, hortas, apoio a pequenos produtores e a empresas com metas ambientais.",
  },
  {
    id: "cat_11",
    nome: "Terceiro setor e projetos sociais",
    curto: "Terceiro setor",
    descricao:
      "Serviços para ONGs, associações, fundações e prefeituras: captação de recursos, projetos para leis de incentivo, gestão de voluntariado e apoio a conselhos.",
  },
  {
    id: "cat_12",
    nome: "Serviços para pessoas e comunidades locais",
    curto: "Pessoas e comunidades",
    descricao:
      "Serviços para pessoas e para o comércio da própria cidade, presenciais, híbridos ou online: idiomas, escrita acadêmica, oficinas para pais e apoio a pequenos comércios.",
  },
  {
    id: "cat_13",
    nome: "Artes, esporte e bem-estar",
    curto: "Artes e bem-estar",
    descricao:
      "Oficinas, programas e experiências de artes, música, recreação e bem-estar que não dependem de registro profissional nem de atividade clínica.",
  },
  {
    id: "cat_14",
    nome: "Educação especial e primeira infância",
    curto: "Inclusão e infância",
    descricao:
      "Formação de famílias e equipes, materiais adaptados e oficinas para pais de crianças pequenas, sem diagnóstico nem terapia.",
  },
];

const POR_ID = new Map(CATEGORIAS_IDEIAS.map((c) => [c.id, c]));

export function categoriaDaIdeia(id: string): CategoriaIdeia | undefined {
  return POR_ID.get(id);
}

export function categoriaValida(id: string): boolean {
  return POR_ID.has(id);
}
