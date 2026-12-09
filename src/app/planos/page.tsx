import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { PapelIcon, PAPEL_LABELS } from "@/components/papel-icon";
import { db } from "@/lib/db";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { PLANOS_DOS_FAVORITOS_DISPONIVEIS } from "@/lib/negocios/favoritos";
import { LIMITE_PLANOS, cotaDePlanos } from "@/lib/planos/cota";
import { ProgressoPlano } from "@/components/progresso-plano";
import { activatePlan, criarPlanoDeFavorito } from "./actions";
import { SubmitButton } from "@/components/submit-button";

const STATUS_LABELS: Record<string, string> = {
  ATIVO: "Ativo",
  PAUSADO: "Pausado",
  CONGELADO: "Congelado",
};

const tituloSecao = "mb-1 font-serif text-lg font-medium tracking-tight text-petrol";

export default async function PlanosPage({ searchParams }: PageProps<"/planos">) {
  const user = await requireActiveAccess();
  const { conflito, trocar } = await searchParams;
  const avisoConflito = typeof conflito === "string" && conflito ? conflito : null;

  const plans = await db.plan.findMany({
    where: { userId: user.id },
    include: { possibility: true, acoes: { orderBy: { sequencia: "asc" } } },
    orderBy: { createdAt: "asc" },
  });
  const cota = cotaDePlanos(plans.length);

  const planoAtivo = plans.find((p) => p.status === "ATIVO") ?? null;
  const outrosPlanos = plans.filter((p) => p.status !== "ATIVO");

  // "Criar minha renda" é a tela de foco: com um negócio em execução, abre direto nele. A lista de
  // outros negócios e o começo de um novo ficam atrás do botão "Quero mudar de negócio" (?trocar=1).
  if (planoAtivo && planoAtivo.acoes.length > 0 && trocar !== "1" && !avisoConflito) {
    redirect(`/planos/${planoAtivo.id}`);
  }

  const planPossibilityIds = new Set(plans.map((p) => p.possibilityId));

  const [availablePossibilities, favoritas, negociosDeFavoritos] = await Promise.all([
    db.possibility.findMany({
      where: {
        round: { diagnostic: { userId: user.id } },
        status: { not: "REJEITADA" },
        id: { notIn: [...planPossibilityIds] },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.ideiaFavorita.findMany({
      where: { userId: user.id, ideia: { status: "APROVADO" } },
      include: { ideia: { select: { id: true, slug: true, nome: true, resumo: true, categoria: true } } },
      orderBy: { createdAt: "desc" },
    }),
    db.possibility.findMany({
      where: { userId: user.id, ideiaId: { not: null } },
      select: { id: true, ideiaId: true, status: true, plan: { select: { id: true } } },
    }),
  ]);
  const negocioDaIdeia = new Map(negociosDeFavoritos.map((n) => [n.ideiaId, n]));

  const botaoCriar = "shrink-0 text-[13px] font-semibold text-petrol hover:underline";
  const semVaga = <span className="shrink-0 text-[13px] text-ink-muted">Sem vagas</span>;
  const itensNovoPlano: { key: string; origem: "feito" | "ideia"; titulo: React.ReactNode; acao: React.ReactNode }[] = [
    ...availablePossibilities.map((p) => ({
      key: `p-${p.id}`,
      origem: "feito" as const,
      titulo: (
        <span className="flex min-w-0 items-center gap-2">
          <PapelIcon papel={p.papel} className="h-[16px] w-[16px] shrink-0 text-petrol" />
          <span className="truncate" title={PAPEL_LABELS[p.papel]}>
            {p.titulo}
          </span>
        </span>
      ),
      acao: cota.esgotada ? (
        semVaga
      ) : (
        <a href={`/adequacao/${p.id}`} className={botaoCriar}>
          Começar este negócio →
        </a>
      ),
    })),
    ...favoritas.map(({ id, ideia }) => {
      const negocio = negocioDaIdeia.get(ideia.id);
      let acao: React.ReactNode;
      if (!PLANOS_DOS_FAVORITOS_DISPONIVEIS) {
        acao = <span className="shrink-0 text-[13px] text-ink-muted">Em breve</span>;
      } else if (negocio?.plan) {
        acao = (
          <a href={`/planos/${negocio.plan.id}`} className={botaoCriar}>
            Abrir este negócio →
          </a>
        );
      } else if (negocio?.status === "REJEITADA") {
        acao = <span className="shrink-0 text-[13px] text-ink-muted">Não coube nas suas condições</span>;
      } else if (negocio) {
        acao = (
          <a href={`/adequacao/${negocio.id}`} className={botaoCriar}>
            Continuar este negócio →
          </a>
        );
      } else if (cota.esgotada) {
        acao = semVaga;
      } else {
        acao = (
          <form action={criarPlanoDeFavorito.bind(null, ideia.id)}>
            <SubmitButton pendingText="Abrindo..." className={botaoCriar}>
              Começar este negócio →
            </SubmitButton>
          </form>
        );
      }
      return {
        key: `f-${id}`,
        origem: "ideia" as const,
        titulo: (
          <a href={`/negocios/${ideia.slug}`} className="block truncate font-medium hover:underline">
            {ideia.nome}
          </a>
        ),
        acao,
      };
    }),
  ];

  return (
    <div className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-20">
      <AppHeader progressLabel="CRIAR MINHA RENDA" />

      {planoAtivo ? (
        <a href={`/planos/${planoAtivo.id}`} className="mb-4 inline-block text-[13px] font-semibold text-petrol hover:underline">
          ← Voltar para a minha renda
        </a>
      ) : null}

      <h1 className="mb-2 font-serif text-2xl font-medium tracking-tight text-petrol">
        {planoAtivo ? "Quero mudar de negócio" : "Criar minha renda"}
      </h1>
      <p className="mb-6 max-w-[60ch] text-[14.5px] leading-[1.6] text-ink-muted">
        {planoAtivo
          ? `Você pode começar até ${LIMITE_PLANOS} negócios, mas só um fica em execução por vez. Ao mudar, o negócio atual fica pausado e o seu progresso fica guardado.`
          : `Aqui você transforma um negócio em renda. Escolha por onde começar e o app monta os passos, em ordem, cada um com checklist. Você executa um negócio de cada vez e pode começar até ${LIMITE_PLANOS}.`}
      </p>

      {avisoConflito ? (
        <p className="mb-5 rounded-lg bg-gold-soft px-4 py-3 text-[13.5px] leading-[1.55] text-ink">
          <span className="font-semibold">Este negócio não coube nas suas condições agora. </span>
          {avisoConflito}
        </p>
      ) : null}

      {/* Plano no formato antigo (por semanas) ainda ativo: só um aviso, sem a tela de foco. */}
      {planoAtivo && planoAtivo.acoes.length === 0 ? (
        <p className="mb-6 rounded-[var(--radius-app)] border border-line bg-paper-raised p-4 text-[13.5px] leading-[1.55] text-ink-muted">
          O negócio &quot;{planoAtivo.possibility.titulo}&quot; está no formato antigo, por semanas, que foi substituído
          pelas ações com checklist. Comece o negócio de novo abaixo para usar o formato novo.
        </p>
      ) : null}

      {/* Os outros negócios já começados, que podem voltar a ser o foco. */}
      {outrosPlanos.length > 0 ? (
        <>
          <h2 className={tituloSecao}>{planoAtivo ? "Outros negócios que você começou" : "Negócios que você começou"}</h2>
          <p className="mb-3 text-[13.5px] text-ink-muted">
            Continuar um deles o coloca em execução e pausa o atual. O progresso de cada um fica guardado.
          </p>
          <div className="mb-9 flex flex-col gap-3">
            {outrosPlanos.map((plan) => {
              const concluidas = plan.acoes.filter((a) => a.status === "CONCLUIDA").length;
              const concluido = plan.acoes.length > 0 && concluidas === plan.acoes.length;
              return (
                <article key={plan.id} className="rounded-[var(--radius-app)] border border-line bg-paper-raised p-4">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <span className="rounded-full bg-line px-2.5 py-0.5 font-mono text-[10px] tracking-wide text-ink-muted uppercase">
                      {concluido ? "Concluído" : STATUS_LABELS[plan.status]}
                    </span>
                    <span className="text-[12px] text-ink-muted">
                      {plan.acoes.length > 0 ? `${concluidas} de ${plan.acoes.length} ações` : "Formato antigo"}
                    </span>
                  </div>
                  <a
                    href={`/planos/${plan.id}`}
                    className="mb-3 flex items-center gap-2 font-serif text-[17px] font-medium text-ink hover:underline"
                  >
                    <PapelIcon papel={plan.possibility.papel} className="h-[17px] w-[17px] shrink-0 text-petrol" />
                    <span title={PAPEL_LABELS[plan.possibility.papel]}>{plan.possibility.titulo}</span>
                  </a>
                  {plan.acoes.length > 0 ? (
                    <div className="mb-3">
                      <ProgressoPlano acoes={plan.acoes} mostrarLegenda={false} />
                    </div>
                  ) : null}
                  <form action={activatePlan.bind(null, plan.id)}>
                    <SubmitButton
                      pendingText="Abrindo..."
                      className="rounded-lg border border-petrol px-4 py-1.5 text-[13px] font-semibold text-petrol transition-colors hover:bg-gold-soft"
                    >
                      Continuar este negócio
                    </SubmitButton>
                  </form>
                </article>
              );
            })}
          </div>
        </>
      ) : null}

      {/* Começar um negócio: as duas portas de entrada e os negócios já escolhidos. */}
      <section className="rounded-[var(--radius-app)] border border-line bg-paper-raised p-5">
        <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3">
          <h2 className="font-serif text-lg font-medium tracking-tight text-petrol">
            {plans.length > 0 ? "Começar outro negócio" : "Escolha por onde começar"}
          </h2>
          <p className="text-[13px] font-semibold text-ink">
            {cota.usados} de {cota.limite} começados
          </p>
        </div>
        <div className="mb-3 flex gap-1.5" aria-hidden>
          {Array.from({ length: LIMITE_PLANOS }, (_, i) => (
            <span key={i} className={`h-2 flex-1 rounded-full ${i < cota.usados ? "bg-gold" : "bg-gold-soft"}`} />
          ))}
        </div>
        <p className="mb-5 text-[13.5px] leading-[1.55] text-ink-muted">
          {cota.esgotada
            ? "Você já começou todos os negócios possíveis. Cada negócio começado conta, mesmo que ainda não tenha sido executado."
            : `${cota.restantes === 1 ? "Resta 1 negócio" : `Restam ${cota.restantes} negócios`} para começar. Cada negócio começado conta, mesmo que você ainda não o tenha executado.`}
        </p>

        {!cota.esgotada ? (
          <div className="mb-5 grid gap-3 sm:grid-cols-2">
            <a
              href="/diagnostico/concluido"
              className="rounded-lg border border-line bg-paper px-4 py-3.5 transition-colors hover:border-petrol"
            >
              <span className="block font-serif text-[16px] font-medium text-petrol">Feitos para você</span>
              <span className="mt-0.5 block text-[13px] leading-[1.5] text-ink-muted">
                5 negócios criados a partir das suas respostas do diagnóstico.
              </span>
              <span className="mt-2 block text-[13px] font-semibold text-petrol">Ver os negócios →</span>
            </a>
            <a
              href="/negocios"
              className="rounded-lg border border-line bg-paper px-4 py-3.5 transition-colors hover:border-petrol"
            >
              <span className="block font-serif text-[16px] font-medium text-petrol">Ideias prontas</span>
              <span className="mt-0.5 block text-[13px] leading-[1.5] text-ink-muted">
                Ideias iguais para todos os professores, para começar já.
              </span>
              <span className="mt-2 block text-[13px] font-semibold text-petrol">Ver as ideias →</span>
            </a>
          </div>
        ) : null}

        {itensNovoPlano.length > 0 ? (
          <>
            <h3 className="mb-2 font-mono text-[11px] tracking-[0.08em] text-gold uppercase">Já escolhidos por você</h3>
            <div className="flex flex-col gap-2.5">
              {itensNovoPlano.map((item) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-3 rounded-lg border border-line bg-paper px-4 py-3 text-[14.5px] text-ink"
                >
                  <span className="min-w-0">
                    <span className="mb-1 block">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 font-mono text-[10px] tracking-wide uppercase ${
                          item.origem === "feito" ? "bg-gold-soft text-petrol" : "bg-line text-ink-muted"
                        }`}
                      >
                        {item.origem === "feito" ? "Feito para você" : "Ideia pronta"}
                      </span>
                    </span>
                    {item.titulo}
                  </span>
                  {item.acao}
                </div>
              ))}
            </div>
          </>
        ) : null}
      </section>
    </div>
  );
}
