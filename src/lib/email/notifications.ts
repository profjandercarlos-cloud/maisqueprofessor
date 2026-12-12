import { getResend, EMAIL_FROM } from "./client";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

// Cabeçalho com a marca em todo e-mail transacional — mesmo layout usado no
// template de convite colado no painel do Supabase (fora do código, por isso
// não dá pra compartilhar a função). ${APP_URL}/icon é a mesma rota gerada
// por src/app/icon.tsx, liberada no proxy pra ficar acessível sem login.
function wrapEmailHtml(bodyHtml: string): string {
  return `<div style="background-color:#f5f3ee;padding:32px 16px;font-family:Arial, Helvetica, sans-serif;">
  <table role="presentation" width="100%" style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="padding:32px 32px 20px;text-align:center;">
        <img src="${APP_URL}/icon" width="40" height="40" alt="Renda Além da Sala" style="display:block;margin:0 auto 8px;" />
        <div style="font-size:15px;font-weight:700;color:#081828;">Renda Além da Sala</div>
      </td>
    </tr>
    <tr>
      <td style="padding:0 32px 32px;color:#333333;font-size:15px;line-height:1.6;">
        ${bodyHtml}
      </td>
    </tr>
  </table>
</div>`;
}

export async function sendAccessExpiringReminder(params: {
  to: string;
  name: string;
  daysRemaining: number;
}) {
  await getResend().emails.send({
    from: EMAIL_FROM,
    to: params.to,
    subject: `Seu acesso expira em ${params.daysRemaining} dias`,
    html: wrapEmailHtml(`<p>Olá, ${params.name}.</p>
<p>Seu Plano Prof+ da Renda Além da Sala expira em ${params.daysRemaining} dias. Renove sua compra para não perder o acesso ao seu plano.</p>`),
  });
}
