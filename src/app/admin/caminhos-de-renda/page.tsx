import { redirect } from "next/navigation";

// A tela antiga de Caminhos de Renda saiu da administração.
// Quem abrir o endereço antigo vai para a tela de ideias de negócios.
export default function CaminhosDeRendaAntigaPage() {
  redirect("/admin/pequenos-negocios");
}
