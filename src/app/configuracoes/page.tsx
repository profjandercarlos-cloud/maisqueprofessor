import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth/require-active-access";
import { tipoDeAcesso } from "@/lib/auth/acesso";
import { formatDate } from "@/lib/format-date";
import { montarLinkCompra } from "@/lib/hotmart/checkout";
import { NOME_PLANO_PAGO } from "@/lib/hotmart/oferta";
import { updateSettings } from "./actions";
import { DeleteAccountForm } from "./delete-account-form";
import { StepErrorBanner } from "@/components/step-error-banner";
import { SubmitButton } from "@/components/submit-button";

const fieldLabel = "mb-1.5 block text-[15px] font-medium text-ink";
const inputClass =
  "w-full rounded-lg border border-line bg-paper px-3.5 py-2.5 text-[15px] text-ink outline-none focus:border-petrol";

export default async function ConfiguracoesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const error = typeof query.error === "string" ? query.error : undefined;
  const deleteError = typeof query.deleteError === "string" ? query.deleteError : undefined;
  const saved = query.saved === "1";

  const user = await requireUser();

  const dbUser = await db.user.findUnique({ where: { id: user.id } });
  if (!dbUser) redirect("/login");

  // Mesma regra do resto do app (pago / expirado / gratuito). Antes só havia
  // "revogado, expirado, ativo com data": conta gratuita (sem data) caía em "revogado".
  const tipoAcesso = tipoDeAcesso(dbUser);
  const linkCompra = montarLinkCompra(dbUser.email, dbUser.name);
  const mensagemAcesso =
    tipoAcesso === "pago"
      ? dbUser.accessExpiresAt
        ? `${NOME_PLANO_PAGO} ativo até ${formatDate(dbUser.accessExpiresAt)}`
        : `${NOME_PLANO_PAGO} ativo`
      : tipoAcesso === "gratuito"
        ? `Conta gratuita. Você pode explorar as ideias de negócios e favoritar as que gostar. O ${NOME_PLANO_PAGO} libera o questionário, o passo a passo para criar a sua renda e o acompanhamento do seu progresso.`
        : dbUser.accessRevokedAt
          ? "Seu acesso foi revogado."
          : `Seu ${NOME_PLANO_PAGO} expirou. Renove sua compra para continuar.`;

  return (
    <div className="mx-auto w-full max-w-[600px] flex-1 px-5 pb-20">
      <AppHeader progressLabel="CONFIGURAÇÕES" />
      <h1 className="mb-7 font-serif text-2xl font-medium tracking-tight text-petrol">
        Configurações
      </h1>

      {saved ? (
        <p className="mb-6 rounded-lg border border-line bg-gold-soft px-4 py-2.5 text-[13.5px] text-ink">
          Configurações salvas.
        </p>
      ) : null}

      <form action={updateSettings} className="mb-10 flex flex-col gap-6">
        <div>
          <label htmlFor="name" className={fieldLabel}>
            Nome
          </label>
          <input id="name" name="name" defaultValue={dbUser.name} required className={inputClass} />
        </div>

        <div>
          <p className={fieldLabel}>E-mail</p>
          <p className="text-[14.5px] text-ink-muted">{dbUser.email}</p>
        </div>

        {error ? <StepErrorBanner error={error} /> : null}

        <SubmitButton
          pendingText="Salvando..."
          className="self-start rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90"
        >
          Salvar
        </SubmitButton>
      </form>

      <div className="mb-10 rounded-[var(--radius-app)] border border-line bg-paper-raised p-5">
        <p className={fieldLabel}>Status de acesso</p>
        <p className="text-[14.5px] text-ink">{mensagemAcesso}</p>
        {tipoAcesso !== "pago" && !dbUser.accessRevokedAt && linkCompra ? (
          <a
            href={linkCompra}
            className="mt-3 inline-block rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90"
          >
            {tipoAcesso === "gratuito" ? `Conhecer o ${NOME_PLANO_PAGO}` : `Renovar meu ${NOME_PLANO_PAGO}`} →
          </a>
        ) : null}
      </div>

      <div className="mb-10 rounded-[var(--radius-app)] border border-line bg-paper-raised p-5">
        <p className={fieldLabel}>Seus dados</p>
        <p className="mb-3 text-[13px] text-ink-muted">
          Pela LGPD, você pode pedir uma cópia de tudo que guardamos sobre você. Este botão gera um
          PDF com seu diagnóstico, os negócios gerados, o relatório e as ações para criar a sua renda,
          incluindo o progresso de cada ação e o checklist.
        </p>
        <a
          href="/api/conta/exportar"
          className="text-[13.5px] font-semibold text-petrol hover:underline"
        >
          Exportar meus dados (PDF) →
        </a>
      </div>

      <div className="rounded-[var(--radius-app)] border border-line bg-paper-raised p-5">
        <p className={fieldLabel}>Zona de risco</p>
        <DeleteAccountForm email={dbUser.email} error={deleteError} />
      </div>
    </div>
  );
}
