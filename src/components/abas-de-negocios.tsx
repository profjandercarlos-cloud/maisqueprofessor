// As duas portas de entrada para um plano, lado a lado: os negócios feitos a partir do diagnóstico
// e as ideias prontas do catálogo. Mesma tela, mesmas regras: de qualquer um sai um plano.
// Na conta gratuita, "Feitos para você" aparece com cadeado e leva à página de compra.

type Aba = "feitos" | "ideias";

const DICA: Record<Aba, string> = {
  feitos: "Negócios criados a partir das suas respostas do diagnóstico. De qualquer um você cria um plano.",
  ideias: "Ideias prontas, iguais para todos os professores. De qualquer uma você cria um plano.",
};

export function AbasDeNegocios({ atual, pago }: { atual: Aba; pago: boolean }) {
  const aba = (ativa: boolean) =>
    `flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-center text-[14px] font-semibold transition-colors ${
      ativa ? "bg-petrol text-paper" : "text-petrol hover:bg-gold-soft"
    }`;

  return (
    <div className="mb-6">
      <nav aria-label="Negócios" className="flex gap-1.5 rounded-xl border border-line bg-paper-raised p-1.5">
        <a
          href={pago ? "/diagnostico/concluido" : "/area-bloqueada?de=%2Fdiagnostico%2Fconcluido"}
          aria-current={atual === "feitos" ? "page" : undefined}
          className={aba(atual === "feitos")}
        >
          Feitos para você
          {!pago ? (
            <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5 shrink-0" aria-hidden>
              <rect x="3.5" y="8" width="11" height="7" rx="1.6" />
              <path d="M6 8V5.8a3 3 0 016 0V8" />
            </svg>
          ) : null}
        </a>
        <a href="/negocios" aria-current={atual === "ideias" ? "page" : undefined} className={aba(atual === "ideias")}>
          Ideias prontas
        </a>
      </nav>
      <p className="mt-2.5 px-1 text-[13px] leading-[1.5] text-ink-muted">{DICA[atual]}</p>
    </div>
  );
}
