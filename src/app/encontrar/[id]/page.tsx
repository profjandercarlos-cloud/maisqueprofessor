import { notFound } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { CartaoDoNegocio } from "@/components/cartao-do-negocio";
import { requireActiveAccess } from "@/lib/auth/require-active-access";
import { carregarFluxo } from "@/lib/rodadas/fluxo";

// A criação do plano roda no envio do botão "Começar este negócio" (1 a 2 minutos).
export const maxDuration = 300;

// O cartão completo de um negócio, aberto a partir da tabela.
export default async function NegocioPage({ params, searchParams }: PageProps<"/encontrar/[id]">) {
  const { id } = await params;
  const { erro } = await searchParams;
  const user = await requireActiveAccess();
  const fluxo = await carregarFluxo(user.id);
  const negocio = fluxo.visiveis.find((n) => n.id === id);
  if (!negocio) notFound();

  return (
    <div className="mx-auto w-full max-w-[760px] flex-1 px-5 pb-20">
      <AppHeader progressLabel="ENCONTRAR MEU NEGÓCIO" />
      <a href="/encontrar" className="mb-4 inline-block text-[13px] font-semibold text-petrol hover:underline">
        ← Voltar à comparação
      </a>
      {erro === "motivo" ? (
        <p className="mb-4 rounded-lg bg-gold-soft px-4 py-3 text-[13.5px] leading-[1.55] text-ink">
          Marque pelo menos um motivo para arquivar.
        </p>
      ) : null}
      <CartaoDoNegocio negocio={negocio} planosCriados={fluxo.planosCriados} />
    </div>
  );
}
