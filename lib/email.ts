import "server-only";
import { serverEnv } from "@/lib/server-env";
import { SITE_URL } from "@/lib/env";

export const isEmailConfigured = () => Boolean(serverEnv.brevoApiKey && serverEnv.brevoSenderEmail);

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Layout de e-mail com a identidade da Prime Tech (tabelas, compatível com clientes de e-mail). */
function layout(title: string, paragraphs: string[], cta?: { label: string; url: string }, footnote?: string) {
  const body = paragraphs.map((p) => `<p style="margin:0 0 14px;line-height:1.6;color:#d4d4d8">${p}</p>`).join("");
  const button = cta
    ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:22px 0"><tr><td style="background:#d7141f;border-radius:10px">
         <a href="${escapeHtml(cta.url)}" style="display:inline-block;padding:14px 26px;color:#fff;font-weight:700;text-decoration:none;font-family:Arial,sans-serif">${escapeHtml(cta.label)}</a>
       </td></tr></table>
       <p style="margin:0 0 14px;font-size:12px;color:#71717a;word-break:break-all">Se o botão não funcionar, copie este endereço: ${escapeHtml(cta.url)}</p>`
    : "";
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#0a0a0c;padding:24px 12px;font-family:Arial,Helvetica,sans-serif">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
    <table role="presentation" width="100%" style="max-width:560px;background:#16161a;border-radius:16px;overflow:hidden;border:1px solid #2a2a31">
      <tr><td style="background:linear-gradient(135deg,#7d0f15,#d7141f);padding:22px 28px">
        <span style="font-size:22px;font-weight:800;letter-spacing:1px;color:#fff">PRIME <span style="color:#f5b51b">TECH</span></span>
        <div style="font-size:11px;letter-spacing:2px;color:#ffe1e1;margin-top:2px">ACESSÓRIOS • TECNOLOGIA</div>
      </td></tr>
      <tr><td style="padding:28px">
        <h1 style="margin:0 0 16px;font-size:22px;color:#fff">${escapeHtml(title)}</h1>
        ${body}${button}
        ${footnote ? `<p style="margin:18px 0 0;font-size:12px;color:#71717a">${footnote}</p>` : ""}
      </td></tr>
      <tr><td style="padding:16px 28px;border-top:1px solid #2a2a31;font-size:12px;color:#71717a">
        Prime Tech · <a href="${SITE_URL}" style="color:#f5b51b">${SITE_URL.replace(/^https?:\/\//, "")}</a>
      </td></tr>
    </table>
  </td></tr></table></body></html>`;
}

export interface SendResult {
  ok: boolean;
  skipped?: boolean;
  error?: string;
}

export async function sendEmail(to: { email: string; name?: string }, subject: string, html: string): Promise<SendResult> {
  if (!isEmailConfigured()) {
    console.warn(`[email] Brevo não configurado. E-mail "${subject}" para ${to.email} não enviado.`);
    return { ok: false, skipped: true, error: "Brevo não configurado" };
  }
  try {
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": serverEnv.brevoApiKey, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        sender: { email: serverEnv.brevoSenderEmail, name: serverEnv.brevoSenderName },
        to: [{ email: to.email, name: to.name || undefined }],
        subject,
        htmlContent: html,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      const text = await res.text();
      console.error("[email] Brevo respondeu", res.status, text.slice(0, 300));
      return { ok: false, error: `Brevo ${res.status}` };
    }
    return { ok: true };
  } catch (e) {
    console.error("[email] falha ao enviar", e);
    return { ok: false, error: "Falha de rede ao enviar e-mail" };
  }
}

export const emails = {
  confirmSignup: (name: string, url: string) =>
    layout(
      "Confirme seu cadastro",
      [`Olá, ${escapeHtml(name)}!`, "Falta só um passo para ativar sua conta na Prime Tech. Clique no botão abaixo para confirmar seu e-mail."],
      { label: "Confirmar e-mail", url },
      "Se você não criou esta conta, ignore esta mensagem.",
    ),
  resetPassword: (name: string, url: string) =>
    layout(
      "Redefinição de senha",
      [`Olá, ${escapeHtml(name)}!`, "Recebemos um pedido para redefinir a senha da sua conta. O link é válido por tempo limitado e só pode ser usado uma vez."],
      { label: "Criar nova senha", url },
      "Se você não pediu a redefinição, ignore este e-mail — sua senha continua a mesma.",
    ),
  welcome: (name: string) =>
    layout(
      "Bem-vindo(a) à Prime Tech!",
      [
        `Olá, ${escapeHtml(name)}! Sua conta foi ativada.`,
        "Agora você pode salvar seu carrinho, ativar notificações de promoções e fazer pedidos direto pelo WhatsApp.",
      ],
      { label: "Ver catálogo", url: `${SITE_URL}/catalogo` },
    ),
  adminGranted: (name: string, by: string) =>
    layout(
      "Você agora é administrador",
      [
        `Olá, ${escapeHtml(name)}!`,
        `${escapeHtml(by)} concedeu a você acesso ao painel administrativo da Prime Tech.`,
        "Entre com seu nome de usuário ou e-mail e a senha cadastrada.",
      ],
      { label: "Acessar o painel", url: `${SITE_URL}/admin` },
    ),
  adminRevoked: (name: string) =>
    layout(
      "Acesso administrativo removido",
      [`Olá, ${escapeHtml(name)}.`, "Seu acesso ao painel administrativo foi removido. Sua conta continua ativa como conta de cliente."],
    ),
};
