import { redirect } from "next/navigation";

// Os negócios agora ficam em "Criar minha renda". Esta rota só existe para links e abas antigas.
export default function RodadaAntigaPage() {
  redirect("/planos");
}
