// Estado de acesso de uma conta. Função pura, de propósito — é a definição
// única de "pago" usada pelo guard das páginas, pelo menu e pelo admin.
//
// O app não tem versão gratuita: só entra quem comprou (Hotmart) ou é administrador.
// - pago: tem validade futura e não foi revogado (admin conta como pago).
// - expirado: qualquer outro caso (validade vencida, revogado ou conta sem validade).
export type TipoAcesso = "pago" | "expirado";

export type EstadoConta = {
  accessExpiresAt: Date | null;
  accessRevokedAt: Date | null;
  isAdmin: boolean;
};

export function tipoDeAcesso(conta: EstadoConta | null | undefined, agora: Date = new Date()): TipoAcesso {
  if (!conta) return "expirado";
  if (conta.isAdmin) return "pago";
  if (conta.accessRevokedAt) return "expirado";
  if (!conta.accessExpiresAt) return "expirado";
  return conta.accessExpiresAt > agora ? "pago" : "expirado";
}

export function temAcessoPago(conta: EstadoConta | null | undefined, agora: Date = new Date()): boolean {
  return tipoDeAcesso(conta, agora) === "pago";
}
