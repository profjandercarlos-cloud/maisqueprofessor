import { SubmitButton } from "@/components/submit-button";
import {
  AREAS_VALORES,
  CANAIS,
  CAPACIDADES_VALORES,
  CLIENTES,
  DEPENDENCIAS_DE_LUGAR,
  DIFICULDADES,
  DISCIPLINAS,
  DISTANCIAS,
  EVIDENCIAS,
  FAMILIAS,
  FORMATOS,
  FORMALIZACOES,
  GANHOS,
  INVESTIMENTOS,
  NIVEIS,
  PRAZOS_PRIMEIRA_RECEITA,
  RECORRENCIAS,
  type FichaIdeia,
} from "@/lib/ideias/ficha";
import { CAPACIDADES } from "@/lib/diagnostico/steps";

const rotuloCap = Object.fromEntries(CAPACIDADES.map((c) => [c.value, c.label]));
const ROTULOS_AREAS: Record<string, string> = {
  negocios: "Negócios, administração e empreendedorismo",
  tecnologia: "Tecnologia, automação e IA",
  dados: "Dados, pesquisa e inteligência",
  gestao: "Gestão de produtos e projetos",
  processos: "Processos e operações",
  marketing: "Marketing, comunicação e vendas",
  escrita: "Escrita, conteúdo e produção editorial",
  design: "Design e criação visual",
  financas: "Finanças e organização de negócios",
  relacoes_humanas: "Relações humanas e atendimento",
  inclusao: "Inclusão e acessibilidade",
  cultura: "Cultura, eventos e produção criativa",
  ciencias_qualidade: "Ciências, qualidade e atividades técnicas",
};

const campo = "rounded-md border border-line bg-paper px-2.5 py-1.5 text-[13.5px]";

function Selecao({ nome, rotulo, opcoes, valor }: { nome: string; rotulo: string; opcoes: readonly { value: string; label: string }[]; valor: string }) {
  return (
    <label className="flex flex-col gap-1 text-[13px]">
      <span className="font-semibold text-petrol">{rotulo}</span>
      <select name={nome} defaultValue={valor} className={campo}>
        {opcoes.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function Marcacoes({ nome, rotulo, valores, rotulos, marcados }: { nome: string; rotulo: string; valores: readonly string[]; rotulos: Record<string, string>; marcados: string[] }) {
  return (
    <fieldset className="flex flex-col gap-1.5 text-[13px] sm:col-span-2">
      <legend className="mb-1 font-semibold text-petrol">{rotulo}</legend>
      <div className="grid gap-x-4 gap-y-1 sm:grid-cols-2">
        {valores.map((v) => (
          <label key={v} className="flex items-start gap-2">
            <input type="checkbox" name={nome} value={v} defaultChecked={marcados.includes(v)} className="mt-[3px]" />
            <span>{rotulos[v] ?? v}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

// Formulário de revisão da ficha de compatibilidade (só no admin).
export function FichaDaIdeiaForm({ ficha, acaoSalvar }: { ficha: FichaIdeia; acaoSalvar: (fd: FormData) => Promise<void> }) {
  return (
    <form action={acaoSalvar} className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-[13px]">
        <span className="font-semibold text-petrol">Perfil compacto (é o que a IA lê para escolher)</span>
        <textarea name="perfilCompacto" rows={3} defaultValue={ficha.perfilCompacto} className={campo} />
      </label>

      <div className="grid gap-3 sm:grid-cols-2">
        <Selecao nome="familia" rotulo="Família de trabalho" opcoes={FAMILIAS} valor={ficha.familia} />
        <Selecao nome="clienteTipico" rotulo="Cliente típico" opcoes={CLIENTES} valor={ficha.clienteTipico} />
        <Selecao nome="formatoEntrega" rotulo="Formato" opcoes={FORMATOS} valor={ficha.formatoEntrega} />
        <Selecao nome="distanciaDaEducacao" rotulo="Distância da educação" opcoes={DISTANCIAS} valor={ficha.distanciaDaEducacao} />
        <Selecao nome="exigeVender" rotulo="Exige vender ativamente" opcoes={NIVEIS} valor={ficha.exigeVender} />
        <Selecao nome="exigeAparecer" rotulo="Exige se expor (vídeo, redes, palestra)" opcoes={NIVEIS} valor={ficha.exigeAparecer} />
        <Selecao nome="barreiraTecnica" rotulo="Barreira técnica" opcoes={NIVEIS} valor={ficha.barreiraTecnica} />
        <Selecao nome="dificuldadeParaIniciante" rotulo="Dificuldade para iniciante" opcoes={DIFICULDADES} valor={ficha.dificuldadeParaIniciante} />
        <Selecao nome="investimentoInicial" rotulo="Investimento para o primeiro serviço" opcoes={INVESTIMENTOS} valor={ficha.investimentoInicial} />
        <Selecao nome="ganha1" rotulo="Como ganha dinheiro (principal)" opcoes={GANHOS} valor={ficha.comoGanha[0]} />
        <label className="flex flex-col gap-1 text-[13px]">
          <span className="font-semibold text-petrol">Como ganha dinheiro (segunda forma, opcional)</span>
          <select name="ganha2" defaultValue={ficha.comoGanha[1] ?? ""} className={campo}>
            <option value="">Nenhuma</option>
            {GANHOS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <div className="flex gap-3">
          <label className="flex flex-1 flex-col gap-1 text-[13px]">
            <span className="font-semibold text-petrol">Piloto: horas/semana (mín.)</span>
            <input name="horasMin" type="number" step="0.5" min="1" max="60" defaultValue={ficha.horasSemanaInicio.minimo} className={campo} />
          </label>
          <label className="flex flex-1 flex-col gap-1 text-[13px]">
            <span className="font-semibold text-petrol">Piloto: horas/semana (máx.)</span>
            <input name="horasMax" type="number" step="0.5" min="1" max="60" defaultValue={ficha.horasSemanaInicio.maximo} className={campo} />
          </label>
        </div>
        <div className="flex gap-3">
          <label className="flex flex-1 flex-col gap-1 text-[13px]">
            <span className="font-semibold text-petrol">Ritmo normal: horas/semana (mín.)</span>
            <input name="ritmoMin" type="number" step="0.5" min="1" max="60" defaultValue={ficha.horasRitmoNormal.minimo} className={campo} />
          </label>
          <label className="flex flex-1 flex-col gap-1 text-[13px]">
            <span className="font-semibold text-petrol">Ritmo normal: horas/semana (máx.)</span>
            <input name="ritmoMax" type="number" step="0.5" min="1" max="60" defaultValue={ficha.horasRitmoNormal.maximo} className={campo} />
          </label>
        </div>
        <Selecao nome="recorrencia" rotulo="Receita se repete?" opcoes={RECORRENCIAS} valor={ficha.recorrencia} />
        <Selecao nome="semanasAtePrimeiraReceita" rotulo="Tempo até a primeira receita" opcoes={PRAZOS_PRIMEIRA_RECEITA} valor={ficha.semanasAtePrimeiraReceita} />
        <Selecao nome="formalizacao" rotulo="Formalização" opcoes={FORMALIZACOES} valor={ficha.formalizacao} />
        <Selecao nome="dependenciaDeLugar" rotulo="Dependência de lugar" opcoes={DEPENDENCIAS_DE_LUGAR} valor={ficha.dependenciaDeLugar} />
        <p className="text-[12.5px] text-ink-muted sm:col-span-2">
          Evidência de demanda (calculada pelas fontes de mercado, não editável): {EVIDENCIAS.find((e) => e.value === ficha.evidenciaDeDemanda)?.label}.
        </p>
        <Marcacoes nome="canaisDoPrimeiroCliente" rotulo="Como o primeiro cliente costuma chegar (1 a 2)" valores={CANAIS.map((c) => c.value)} rotulos={Object.fromEntries(CANAIS.map((c) => [c.value, c.label]))} marcados={ficha.canaisDoPrimeiroCliente} />
        <Marcacoes nome="disciplinasQueAjudam" rotulo="Disciplinas em que a experiência de sala dá vantagem (0 a 3; nenhuma = qualquer uma)" valores={DISCIPLINAS.map((d) => d.value)} rotulos={Object.fromEntries(DISCIPLINAS.map((d) => [d.value, d.label]))} marcados={ficha.disciplinasQueAjudam} />
        <Marcacoes nome="capacidades" rotulo="Capacidades que mais pesam (2 a 4)" valores={CAPACIDADES_VALORES} rotulos={rotuloCap} marcados={ficha.capacidades} />
        <Marcacoes nome="areasParaAprender" rotulo="Áreas que a pessoa precisaria dominar (1 a 3)" valores={AREAS_VALORES} rotulos={ROTULOS_AREAS} marcados={ficha.areasParaAprender} />
        <label className="flex items-center gap-2 text-[13px] sm:col-span-2">
          <input type="checkbox" name="exigeOutroIdioma" defaultChecked={ficha.exigeOutroIdioma} />
          <span className="font-semibold text-petrol">Exige fluência em outro idioma</span>
        </label>
        <label className="flex flex-col gap-1 text-[13px] sm:col-span-2">
          <span className="font-semibold text-petrol">Especialidades que poderiam ajudar (separe por vírgula, até 4)</span>
          <input name="especialidadesRelacionadas" defaultValue={ficha.especialidadesRelacionadas.join(", ")} className={campo} />
        </label>
      </div>

      <SubmitButton pendingText="Salvando..." className="self-start rounded-lg bg-gold px-4 py-2 text-[13.5px] font-semibold text-paper hover:opacity-90">
        Salvar e marcar como revisada
      </SubmitButton>
    </form>
  );
}
