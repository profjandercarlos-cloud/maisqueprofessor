"use client";

import { useActionState, useState } from "react";
import { salvarRegistro, type EstadoDoRegistro } from "@/app/planos/[planId]/acoes/[acaoId]/actions";
import type { Campo, Registros } from "@/lib/plano/metas";

const caixa =
  "w-full rounded-lg border border-line bg-paper px-3 py-2.5 text-[14.5px] leading-[1.5] text-ink focus:border-petrol focus:outline-none";

// Os registros de uma ação. Os campos são controlados para o texto não sumir depois de salvar.
export function RegistroDaAcao({
  planId,
  acaoId,
  campos,
  registros,
  concluida,
}: {
  planId: string;
  acaoId: string;
  campos: Campo[];
  registros: Registros;
  concluida: boolean;
}) {
  const [valores, setValores] = useState<Registros>(() =>
    Object.fromEntries(campos.map((c) => [c.id, registros[c.id] ?? c.inicial ?? ""])),
  );
  const [estado, enviar, enviando] = useActionState<EstadoDoRegistro, FormData>(
    salvarRegistro.bind(null, planId, acaoId),
    {},
  );

  return (
    <form action={enviar} className="flex flex-col gap-4">
      {campos.map((c) => {
        const props = {
          id: c.id,
          name: c.id,
          value: valores[c.id],
          onChange: (e: { target: { value: string } }) => setValores((v) => ({ ...v, [c.id]: e.target.value })),
          className: caixa,
        };
        return (
          <div key={c.id}>
            <label htmlFor={c.id} className="mb-1.5 block text-[13.5px] font-semibold text-petrol">
              {c.rotulo}
              {c.opcional ? <span className="font-normal text-ink-muted"> (opcional)</span> : null}
            </label>
            {c.ajuda ? <p className="mb-1.5 text-[12.5px] text-ink-muted">{c.ajuda}</p> : null}
            {c.tipo === "opcao" ? (
              <select {...props}>
                <option value="">Escolha...</option>
                {c.opcoes?.map((o) => (
                  <option key={o.rotulo} value={o.rotulo}>
                    {o.rotulo}
                  </option>
                ))}
              </select>
            ) : c.tipo === "longo" ? (
              <textarea {...props} rows={3} maxLength={3000} />
            ) : (
              <input {...props} type={c.tipo === "data" ? "date" : "text"} maxLength={500} />
            )}
          </div>
        );
      })}

      {estado.erro ? (
        <ul role="alert" className="list-disc rounded-lg border border-gold bg-gold-soft py-3 pr-4 pl-8 text-[13.5px] text-ink">
          {estado.erro.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      ) : null}
      {estado.salvo && !enviando ? (
        <p role="status" className="text-[13.5px] font-semibold text-petrol">
          {concluida ? "Salvo. Ação concluída." : "Salvo."}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <button
          type="submit"
          name="intencao"
          value="concluir"
          disabled={enviando}
          className="rounded-lg bg-gold px-5 py-2.5 text-sm font-semibold text-paper transition-colors hover:opacity-90 disabled:opacity-60"
        >
          {enviando ? "Salvando..." : concluida ? "Salvar alterações" : "Salvar e concluir"}
        </button>
        {!concluida ? (
          <button
            type="submit"
            name="intencao"
            value="salvar"
            disabled={enviando}
            className="rounded-lg border border-petrol px-4 py-2 text-[13px] font-semibold text-petrol transition-colors hover:bg-gold-soft disabled:opacity-60"
          >
            Salvar e continuar depois
          </button>
        ) : null}
      </div>
    </form>
  );
}
