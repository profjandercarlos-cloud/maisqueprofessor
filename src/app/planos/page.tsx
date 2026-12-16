import { AppHeader } from "@/components/app-header";
import { PapelIcon } from "@/components/papel-icon";
import { ProgressoPlano } from "@/components/progresso-plano";
import { SubmitButton } from "@/components/submit-button";
import { db } from "@/lib/db";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { lerTrilha, proximoPasso } from "@/lib/plano/metas";
import { LIMITE_DE_PLANOS } from "@/lib/rodadas/regras";
import { activatePlan } from "./actions";

const botaoPrincipal =
  "inline-block rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90";

// "Meu Plano de Ações": só os planos de ações (até 5, um em execução por vez). Escolher o negócio é
// na outra área, "Encontrar meu negócio".
export default async function CriarMinhaRendaPage() {
  const user = await requireActiveAccess();
  const planos = await db.plan.findMany({
    where: { userId: user.id },
    include: { possibility: true, acoes: { orderBy: { sequencia: "asc" } } },
    orderBy: { createdAt: "asc" },
  });
  const ordenados = [...planos].sort((a, b) => Number(b.status === "ATIVO") - Number(a.status === "ATIVO"));
  const restantes = LIMITE_DE_PLANOS - ordenados.length;

  return (
    <div className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-20">
      <AppHeader progressLabel="CRIAR MINHA RENDA" />
      <a href="/" className="mb-4 inline-block text-[13px] font-semibold text-petrol hover:underline">
        ← Voltar ao Painel
      </a>
      <h1 className="mb-2 font-serif text-2xl font-medium tracking-tight text-petrol">Meu Plano de Ações</h1>
      <p className="mb-6 max-w-[60ch] text-[14.5px] leading-[1.6] text-ink-muted">
        Aqui você executa o começo dos negócios que escolheu. Pode ter até {LIMITE_DE_PLANOS} planos de ações, com um em
        execução por vez.
      </p>

      {ordenados.length === 0 ? (
        <section className="rounded-[var(--radius-app)] border border-gold bg-gold-soft p-6">
          <h2 className="mb-2 font-serif text-[21px] font-medium tracking-tight text-petrol">Você ainda não criou um plano.</h2>
          <p className="mb-5 max-w-[52ch] text-[15px] leading-[1.6] text-ink">
            Escolha uma ideia de negócio em &quot;Encontrar meu negócio&quot; e toque em &quot;Começar com esta ideia&quot;. O plano de
            ações aparece aqui.
          </p>
          <a href="/encontrar" className={botaoPrincipal}>
            Escolher uma ideia de negócio →
          </a>
        </section>
      ) : (
        <div className="flex flex-col gap-4">
          {ordenados.map((plano) => {
            const ativo = plano.status === "ATIVO";
            const trilha = lerTrilha(plano.trilha);
            const passo = proximoPasso(plano.acoes, trilha);
            return (
              <article
                key={plano.id}
                className={`rounded-[var(--radius-app)] bg-paper-raised p-5 ${
                  ativo ? "border-2 border-petrol shadow-[var(--shadow)]" : "border border-line"
                }`}
              >
                <p className="mb-2 font-mono text-[10.5px] tracking-[0.06em] text-gold uppercase">
                  {ativo ? "Em execução" : "Pausado"}
                </p>
                <a
                  href={`/planos/${plano.id}`}
                  className="mb-3 flex items-center gap-2.5 font-serif text-[19px] leading-tight font-medium tracking-tight text-petrol hover:underline"
                >
                  <PapelIcon papel={plano.possibility.papel} className="h-[18px] w-[18px] shrink-0 text-petrol" />
                  <span>{plano.possibility.titulo}</span>
                </a>
                {plano.acoes.length > 0 ? (
                  <div className="mb-3">
                    <ProgressoPlano acoes={plano.acoes} trilha={trilha} />
                  </div>
                ) : null}
                {ativo ? (
                  <>
                    {passo.tipo !== "fim" ? (
                      <p className="mb-4 text-[13.5px] leading-[1.55] text-ink-muted">
                        <span className="font-semibold text-ink">Próximo passo:</span>{" "}
                        {passo.tipo === "acao" ? `${passo.acao.nome} (meta ${passo.meta})` : `abrir a meta ${passo.meta}`}
                      </p>
                    ) : null}
                    <a href={`/planos/${plano.id}`} className={botaoPrincipal}>
                      Continuar →
                    </a>
                  </>
                ) : (
                  <form action={activatePlan.bind(null, plano.id)}>
                    <SubmitButton
                      pendingText="Abrindo..."
                      className="rounded-lg border border-petrol px-4 py-2 text-[13px] font-semibold text-petrol transition-colors hover:bg-gold-soft"
                    >
                      Colocar este em execução
                    </SubmitButton>
                  </form>
                )}
              </article>
            );
          })}
          {restantes > 0 ? (
            <p className="text-[13.5px] text-ink-muted">
              Você ainda pode criar {restantes === 1 ? "mais 1 plano" : `mais ${restantes} planos`}.{" "}
              <a href="/encontrar" className="font-semibold text-petrol hover:underline">
                Ver as minhas ideias de negócio →
              </a>
            </p>
          ) : null}
        </div>
      )}
    </div>
  );
}
