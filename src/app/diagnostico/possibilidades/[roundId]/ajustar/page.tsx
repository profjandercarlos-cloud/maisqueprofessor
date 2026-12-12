import { redirect } from "next/navigation";

// O ajuste de negócios foi substituído pelo fluxo de rodadas em "Criar minha renda".
export default function AjustarAntigoPage() {
  redirect("/planos");
}
