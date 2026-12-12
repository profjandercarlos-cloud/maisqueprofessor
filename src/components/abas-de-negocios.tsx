// As duas portas de entrada para um plano, lado a lado: os negócios feitos a partir do diagnóstico
// e as ideias prontas do catálogo. Mesma tela, mesmas regras: de qualquer um sai um plano.

type Aba = "feitos" | "ideias";

const DICA: Record<Aba, string> = {
  feitos: "Negócios criados a partir das suas respostas do diagnóstico. De qualquer um você cria um plano.",
  ideias: "Ideias prontas, iguais para todos os professores. De qualquer uma você cria um plano.",
};

export function AbasDeNegocios({ atual }: { atual: Aba }) {
  const aba = (ativa: boolean) =>
    `flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2.5 text-center text-[14px] font-semibold transition-colors ${
      ativa ? "bg-petrol text-paper" : "text-petrol hover:bg-gold-soft"
    }`;

  return (
    <div className="mb-6">
      <nav aria-label="Negócios" className="flex gap-1.5 rounded-xl border border-line bg-paper-raised p-1.5">
        <a
          href="/diagnostico/concluido"
          aria-current={atual === "feitos" ? "page" : undefined}
          className={aba(atual === "feitos")}
        >
          Feitos para você
        </a>
        <a href="/negocios" aria-current={atual === "ideias" ? "page" : undefined} className={aba(atual === "ideias")}>
          Ideias prontas
        </a>
      </nav>
      <p className="mt-2.5 px-1 text-[13px] leading-[1.5] text-ink-muted">{DICA[atual]}</p>
    </div>
  );
}
