const PASSOS: { titulo: string; texto: string }[] = [
  {
    titulo: "Diagnóstico",
    texto:
      "São 21 perguntas sobre a sua experiência, as suas habilidades e competências, o que você quer e o seu momento de vida. A maioria é objetiva, de marcar, e dá para parar e continuar depois: tudo fica salvo. São essas respostas que norteiam a escolha dos negócios.",
  },
  {
    titulo: "Negócios",
    texto:
      "A sua experiência, as suas habilidades e competências e o seu momento de vida mostram os 3 negócios mais adequados para você, com o porquê de cada um. Se algum não servir, é só dizer o motivo, que buscamos outras opções.",
  },
  {
    titulo: "Começar",
    texto:
      "De cada negócio que você escolher, montamos o passo a passo para criar a sua renda: as ações em ordem, cada uma com checklist. Você pode começar até 3 negócios, e só um fica em execução por vez.",
  },
  {
    titulo: "Execução",
    texto:
      "Você executa o negócio em andamento ação por ação, marca presença nos dias em que se compromete e conquista medalhas a cada marco.",
  },
];

// Primeira tela do diagnóstico: o que vem pela frente, antes da primeira pergunta. Os quatro nomes são
// os mesmos do mapa do Painel e da faixa "Passo X de 4".
export function IntroDoDiagnostico({
  comecarHref,
  rotuloDoBotao = "Começar o diagnóstico",
}: {
  comecarHref: string;
  rotuloDoBotao?: string;
}) {
  return (
    <div>
      <a href="/" className="mb-5 inline-block text-[13px] font-semibold text-petrol hover:underline">
        ← Voltar ao Painel
      </a>
      <br />
      <span className="mb-[18px] inline-block rounded-full bg-badge-bg px-2.5 py-[5px] font-mono text-[11px] tracking-[0.12em] text-badge-text uppercase">
        Antes de começar
      </span>
      <h1 className="mb-3 font-serif text-[clamp(26px,5vw,34px)] leading-[1.15] font-medium tracking-tight text-petrol">
        Como o app funciona
      </h1>
      <p className="mb-7 max-w-[52ch] text-[15.5px] text-ink-muted">
        Em quatro passos, você sai das suas respostas e chega a um negócio sendo executado.
      </p>

      <ol className="mb-7 flex flex-col gap-4">
        {PASSOS.map((p, i) => (
          <li key={p.titulo} className="flex gap-3.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-gold bg-gold-soft font-mono text-[12px] font-semibold text-petrol">
              {i + 1}
            </span>
            <div className="min-w-0">
              <p className="font-serif text-[17px] font-medium text-ink">{p.titulo}</p>
              <p className="text-[14.5px] leading-[1.6] text-ink-muted">{p.texto}</p>
            </div>
          </li>
        ))}
      </ol>

      <p className="mb-7 rounded-lg bg-gold-soft px-4 py-3 text-[13.5px] leading-[1.55] text-ink">
        <span className="font-semibold">Uma dica:</span> não existe resposta certa. Quanto mais concreto você for, contando
        o que de fato aconteceu com você, mais certeiros ficam os negócios.
      </p>

      <a
        href={comecarHref}
        className="inline-block rounded-lg bg-gold px-6 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90"
      >
        {rotuloDoBotao} →
      </a>
    </div>
  );
}
