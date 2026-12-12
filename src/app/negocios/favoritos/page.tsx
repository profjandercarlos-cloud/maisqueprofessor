import { AppHeader } from "@/components/app-header";
import { FavoritoButton } from "@/components/favorito-button";
import { db } from "@/lib/db";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { categoriaDaIdeia } from "@/lib/ideias/categorias";
import { PLANOS_POR_CONTA } from "@/lib/negocios/favoritos";

export default async function MeusFavoritosPage() {
  const user = await requireActiveAccess();

  const itens = await db.ideiaFavorita.findMany({
      where: { userId: user.id, ideia: { status: "APROVADO" } },
      include: { ideia: true },
      orderBy: { createdAt: "desc" },
    });
  const qtd = itens.length;

  return (
    <div className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-20">
      <AppHeader progressLabel="NEGÓCIOS" />

      <a href="/negocios" className="mb-4 inline-block text-[13px] font-semibold text-petrol hover:underline">
        ← Todas as ideias prontas
      </a>

      <h1 className="mb-1 font-serif text-2xl font-medium tracking-tight text-petrol">Meus favoritos</h1>
      <p className="mb-6 text-[14.5px] text-ink-muted">
        {qtd === 0
          ? "As ideias que você favoritar aparecem aqui."
          : `${qtd} ${qtd === 1 ? "ideia favoritada" : "ideias favoritadas"}.`}
      </p>

      {qtd === 0 ? (
        <div className="rounded-[var(--radius-app)] border border-dashed border-line bg-paper-raised p-6 text-[14.5px] text-ink-muted">
          Você ainda não favoritou nenhuma ideia. Toque no coração de uma ideia para guardá-la aqui.{" "}
          <a href="/negocios" className="font-semibold text-petrol hover:underline">
            Ver as ideias prontas
          </a>
        </div>
      ) : (
        <ul className="flex flex-col gap-2.5">
          {itens.map(({ id, ideia }) => (
            <li key={id} className="relative">
              <a
                href={`/negocios/${ideia.slug}`}
                className="block rounded-[var(--radius-app)] border border-line bg-paper-raised py-4 pr-14 pl-4 transition-colors hover:border-petrol"
              >
                <span className="mb-0.5 block font-mono text-[10.5px] tracking-wide text-ink-muted uppercase">
                  {categoriaDaIdeia(ideia.categoria)?.curto}
                </span>
                <span className="block font-serif text-[18px] font-medium text-petrol">{ideia.nome}</span>
                <span className="mt-1 line-clamp-2 block text-[13.5px] leading-[1.5] text-ink-muted">
                  {ideia.resumo}
                </span>
              </a>
              <div className="absolute top-3 right-3">
                <FavoritoButton slug={ideia.slug} favorito />
              </div>
            </li>
          ))}
        </ul>
      )}

      {qtd > 0 ? (
        <section className="mt-8 rounded-[var(--radius-app)] border border-gold bg-paper-raised p-5">
          <h2 className="mb-1.5 font-serif text-[19px] font-medium tracking-tight text-petrol">
            Comece um dos seus favoritos
          </h2>
          <p className="mb-4 text-[14.5px] leading-[1.6] text-ink">
            Escolha até {PLANOS_POR_CONTA} dos seus favoritos. Cada um vira uma lista de ações essenciais, na ordem
            certa, cada uma com checklist e orientações. Você começa por um negócio e abre os outros quando estiver
            pronto.
          </p>
          <a
            href="/planos"
            className="inline-block rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90"
          >
            Começar um dos meus favoritos →
          </a>
        </section>
      ) : null}
    </div>
  );
}
