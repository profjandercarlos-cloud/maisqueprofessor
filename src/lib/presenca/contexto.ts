// Dados da pessoa que a chamada e as mensagens usam: o nome e a próxima ação do plano ativo.
import { db } from "@/lib/db";
import { lerTrilha, proximoPasso } from "@/lib/plano/metas";

export type ContextoDaPessoa = {
  nome: string | null;
  plano: { id: string; titulo: string } | null;
  proximaAcao: string | null;
};

export async function contextoDaPessoa(userId: string): Promise<ContextoDaPessoa> {
  const [usuario, plano] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { name: true } }),
    db.plan.findFirst({
      where: { userId, status: "ATIVO" },
      select: {
        id: true,
        possibility: { select: { titulo: true } },
        trilha: true,
        acoes: { orderBy: { sequencia: "asc" }, select: { sequencia: true, nome: true, status: true, meta: true, caminho: true } },
      },
    }),
  ]);

  const passo = plano ? proximoPasso(plano.acoes, lerTrilha(plano.trilha)) : null;

  return {
    nome: usuario?.name?.trim() || null,
    plano: plano ? { id: plano.id, titulo: plano.possibility.titulo } : null,
    proximaAcao: passo?.tipo === "acao" ? passo.acao.nome : null,
  };
}

// Só aceita caminhos internos do app (evita redirecionar para fora por um parâmetro adulterado).
export function caminhoSeguro(valor: string, padrao = "/"): string {
  return valor.startsWith("/") && !valor.startsWith("//") && !valor.includes("\\") ? valor : padrao;
}
