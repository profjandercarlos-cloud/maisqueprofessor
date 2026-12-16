// Ficha de compatibilidade de uma ideia do catálogo: o que o seletor do diagnóstico usa para
// casar a ideia com o perfil do professor. NUNCA é exibida ao professor; vive só no admin e na IA.
//
// Os valores de `capacidades` são os MESMOS da pergunta do diagnóstico (src/lib/diagnostico/steps.ts),
// de propósito. As `areasParaAprender` da ficha são mais detalhadas que as alternativas que a pessoa vê
// (que são agrupadas em grandes áreas); quem casa as duas é a IA do seletor, lendo os rótulos.
import { z } from "zod";

export const FICHA_VERSAO = 1;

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
  familia: z.enum(vals(FAMILIAS)),
  clienteTipico: z.enum(vals(CLIENTES)),
  formatoEntrega: z.enum(vals(FORMATOS)),
  capacidades: z.array(z.enum(CAPACIDADES_VALORES)).min(2).max(5),
  areasParaAprender: z.array(z.enum(AREAS_VALORES)).min(1).max(3),
  exigeVender: z.enum(vals(NIVEIS)),
  exigeAparecer: z.enum(vals(NIVEIS)),
  barreiraTecnica: z.enum(vals(NIVEIS)),
  investimentoInicial: z.enum(vals(INVESTIMENTOS)),
  horasSemanaInicio: z.object({ minimo: z.number().min(1).max(60), maximo: z.number().min(1).max(60) }),
  exigeOutroIdioma: z.boolean(),
  distanciaDaEducacao: z.enum(vals(DISTANCIAS)),
  dificuldadeParaIniciante: z.enum(vals(DIFICULDADES)),
  especialidadesRelacionadas: z.array(z.string().min(1).max(60)).max(4),
  perfilCompacto: z.string().min(20).max(320),
  // Opcional: as fichas feitas antes deste campo continuam válidas.
  comoGanha: z.array(z.enum(vals(GANHOS))).min(1).max(2).optional(),
});

export type FichaIdeia = z.infer<typeof fichaSchema>;

export function lerFicha(json: unknown): FichaIdeia | null {
  const r = fichaSchema.safeParse(json);
  return r.success ? r.data : null;
}
