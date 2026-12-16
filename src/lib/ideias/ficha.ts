// Ficha de compatibilidade de uma ideia do catálogo: o que o seletor do diagnóstico usa para
// casar a ideia com o perfil do professor. NUNCA é exibida ao professor; vive só no admin e na IA.
//
// Os valores de `capacidades` são os MESMOS da pergunta do diagnóstico (src/lib/diagnostico/steps.ts),
// de propósito. As `areasParaAprender` da ficha são mais detalhadas que as alternativas que a pessoa vê
// (que são agrupadas em grandes áreas); quem casa as duas é a IA do seletor, lendo os rótulos.
import { z } from "zod";

export const FICHA_VERSAO = 1;
// Formato do conteúdo da ficha. A versão acima fica em 1 de propósito: o código anterior só aceita 1 e
// ignora campos que não conhece, então fichas no formato 2 continuam legíveis por ele até a troca.
export const FICHA_FORMATO = 2;

export const FAMILIAS = [
  { value: "ensino_formacao", label: "Ensinar e treinar" },
  { value: "conteudo_design", label: "Produzir conteúdo e design" },
  { value: "marketing_vendas", label: "Marketing e vendas" },
  { value: "operacao_administrativa", label: "Rotinas administrativas e gestão" },
  { value: "pesquisa_dados", label: "Pesquisa e análise de dados" },
  { value: "tecnologia_automacao", label: "Tecnologia e automação" },
  { value: "eventos_comunidades", label: "Eventos e comunidades" },
] as const;

// Como a ideia ganha dinheiro (de 1 a 2, a principal primeiro). Aparece na tabela comparativa.
export const GANHOS = [
  { value: "projeto", label: "Por projeto" },
  { value: "mensalidade", label: "Mensalidade ou assinatura" },
  { value: "turmas", label: "Cursos e turmas" },
  { value: "produto", label: "Venda de produto" },
  { value: "comissao", label: "Comissão ou taxa por intermediar" },
  { value: "evento", label: "Ingressos, inscrições e patrocínio" },
] as const;

// A receita se repete sem o cliente ser reconquistado? Responde à preferência por renda previsível.
export const RECORRENCIAS = [
  { value: "avulsa", label: "Avulsa (cada entrega precisa de nova venda)" },
  { value: "mista", label: "Mista (projetos com acompanhamento ou renovação frequente)" },
  { value: "recorrente", label: "Recorrente (mensalidade ou contrato contínuo)" },
] as const;

// Do início do preparo até a primeira receita.
export const PRAZOS_PRIMEIRA_RECEITA = [
  { value: "ate_4", label: "Até 4 semanas" },
  { value: "de_5_a_8", label: "De 5 a 8 semanas" },
  { value: "de_9_a_16", label: "De 9 a 16 semanas" },
  { value: "mais_de_16", label: "Mais de 16 semanas" },
] as const;

// Como o primeiro cliente costuma chegar. Os valores são os mesmos da pergunta "primeiros clientes" do diagnóstico.
export const CANAIS = [
  { value: "conhecidos", label: "Pessoas que a pessoa já conhece (indicação)" },
  { value: "escolas", label: "Escolas e instituições de contato direto" },
  { value: "redes", label: "Redes sociais e conteúdo" },
  { value: "empresas", label: "Abordagem direta a empresas" },
  { value: "plataformas", label: "Plataformas que já reúnem clientes" },
  { value: "parcerias", label: "Parcerias com quem já tem clientes" },
] as const;

// Grupos de disciplina em que a experiência de sala de aula ajuda a entregar a ideia. Lista vazia = qualquer disciplina.
export const DISCIPLINAS = [
  { value: "linguagens", label: "Linguagens (português, literatura, redação, idiomas)" },
  { value: "exatas", label: "Matemática e física" },
  { value: "ciencias_natureza", label: "Ciências da natureza (biologia, química, ciências)" },
  { value: "humanas", label: "Ciências humanas (história, geografia, filosofia, sociologia)" },
  { value: "artes_corpo", label: "Artes, música e educação física" },
  { value: "primeira_infancia", label: "Educação infantil, alfabetização e anos iniciais" },
  { value: "tecnica_tecnologia", label: "Informática e cursos técnicos" },
] as const;

export const FORMALIZACOES = [
  { value: "nao_exige", label: "Pode começar sem CNPJ (atende principalmente pessoas)" },
  { value: "emite_nota", label: "O cliente costuma pedir nota fiscal ou CNPJ" },
  { value: "exige_registro", label: "Exige registro, licença ou autorização específica" },
] as const;

export const DEPENDENCIAS_DE_LUGAR = [
  { value: "nenhuma", label: "Funciona de qualquer cidade" },
  { value: "mercado_local", label: "Depende de clientes da região" },
  { value: "cidade_grande", label: "Depende de mercado de cidade grande" },
] as const;

export const EVIDENCIAS = [
  { value: "forte", label: "Duas ou mais fontes de mercado" },
  { value: "indicios", label: "Uma fonte de mercado" },
  { value: "hipotese", label: "Sem fonte de mercado (hipótese)" },
] as const;

export const CLIENTES = [
  { value: "empresas", label: "Empresas" },
  { value: "escolas_instituicoes", label: "Escolas e instituições" },
  { value: "pessoas_familias", label: "Pessoas e famílias" },
  { value: "misto", label: "Misto" },
] as const;

export const FORMATOS = [
  { value: "remoto", label: "Remoto" },
  { value: "presencial", label: "Presencial" },
  { value: "hibrido", label: "Híbrido" },
] as const;

export const NIVEIS = [
  { value: "baixa", label: "Baixa" },
  { value: "media", label: "Média" },
  { value: "alta", label: "Alta" },
] as const;

export const INVESTIMENTOS = [
  { value: "SEM_INVESTIMENTO", label: "Nenhum" },
  { value: "ATE_300", label: "Até R$300" },
  { value: "DE_300_A_1000", label: "Entre R$300 e R$1.000" },
  { value: "ACIMA_DE_1000", label: "Acima de R$1.000" },
] as const;

export const DISTANCIAS = [
  { value: "proxima", label: "Próxima da educação" },
  { value: "media", label: "Intermediária" },
  { value: "distante", label: "Distante da educação" },
] as const;

export const DIFICULDADES = [
  { value: "acessivel", label: "Acessível para quem está começando" },
  { value: "moderada", label: "Moderada (exige algum preparo)" },
  { value: "exigente", label: "Exigente (exige preparo ou estrutura)" },
] as const;

export const CAPACIDADES_VALORES = [
  "investigar", "organizar", "explicar", "escrever", "pesquisar", "orientar", "vinculos", "resolver",
  "planejar", "liderar", "improvisar", "numeros", "tecnologia", "criar_visual", "negociar",
] as const;

export const AREAS_VALORES = [
  "negocios", "tecnologia", "dados", "gestao", "processos", "marketing", "escrita", "design",
  "financas", "relacoes_humanas", "inclusao", "cultura", "ciencias_qualidade",
] as const;

const vals = <T extends readonly { value: string }[]>(l: T) => l.map((x) => x.value) as [T[number]["value"], ...T[number]["value"][]];

export const fichaSchema = z.object({
  versao: z.literal(FICHA_VERSAO),
  formato: z.literal(FICHA_FORMATO),
  familia: z.enum(vals(FAMILIAS)),
  clienteTipico: z.enum(vals(CLIENTES)),
  formatoEntrega: z.enum(vals(FORMATOS)),
  capacidades: z.array(z.enum(CAPACIDADES_VALORES)).min(2).max(4),
  areasParaAprender: z.array(z.enum(AREAS_VALORES)).min(1).max(3),
  exigeVender: z.enum(vals(NIVEIS)),
  exigeAparecer: z.enum(vals(NIVEIS)),
  barreiraTecnica: z.enum(vals(NIVEIS)),
  investimentoInicial: z.enum(vals(INVESTIMENTOS)),
  // Horas do piloto (o mínimo para entregar o primeiro serviço) e do ritmo normal depois de rodando.
  horasSemanaInicio: z.object({ minimo: z.number().min(1).max(60), maximo: z.number().min(1).max(60) }),
  horasRitmoNormal: z.object({ minimo: z.number().min(1).max(60), maximo: z.number().min(1).max(60) }),
  exigeOutroIdioma: z.boolean(),
  distanciaDaEducacao: z.enum(vals(DISTANCIAS)),
  dificuldadeParaIniciante: z.enum(vals(DIFICULDADES)),
  especialidadesRelacionadas: z.array(z.string().min(1).max(60)).max(4),
  perfilCompacto: z.string().min(20).max(320),
  comoGanha: z.array(z.enum(vals(GANHOS))).min(1).max(2),
  recorrencia: z.enum(vals(RECORRENCIAS)),
  semanasAtePrimeiraReceita: z.enum(vals(PRAZOS_PRIMEIRA_RECEITA)),
  canaisDoPrimeiroCliente: z.array(z.enum(vals(CANAIS))).min(1).max(2),
  disciplinasQueAjudam: z.array(z.enum(vals(DISCIPLINAS))).max(3),
  formalizacao: z.enum(vals(FORMALIZACOES)),
  dependenciaDeLugar: z.enum(vals(DEPENDENCIAS_DE_LUGAR)),
  // Não vem da IA: o código calcula pelas fontes de mercado da ideia (ver evidenciaDasFontes).
  evidenciaDeDemanda: z.enum(vals(EVIDENCIAS)),
});

export function evidenciaDasFontes(quantidade: number): (typeof EVIDENCIAS)[number]["value"] {
  return quantidade >= 2 ? "forte" : quantidade === 1 ? "indicios" : "hipotese";
}

export type FichaIdeia = z.infer<typeof fichaSchema>;

export function lerFicha(json: unknown): FichaIdeia | null {
  const r = fichaSchema.safeParse(json);
  return r.success ? r.data : null;
}
