import { redirect } from "next/navigation";

// Os negócios agora ficam em "Encontrar meu negócio". Esta rota só existe para links e abas antigas.
export default function RodadaAntigaPage() {
  redirect("/encontrar");
}
