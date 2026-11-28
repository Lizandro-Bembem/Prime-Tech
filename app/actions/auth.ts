"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { emails, isEmailConfigured, sendEmail } from "@/lib/email";
import { SITE_URL } from "@/lib/env";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { fieldErrors, forgotSchema, profileSchema, resetSchema, signInSchema, signUpSchema } from "@/lib/validation";
import { getSession } from "@/lib/auth";
import type { ActionResult, Topic } from "@/lib/types";

function safeNext(next: unknown, fallback = "/conta"): string {
  const n = typeof next === "string" ? next : "";
  return n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/\\") ? n : fallback;
}

// ---------------------------------------------------------------- LOGIN
export async function signInAction(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = signInSchema.safeParse({ identifier: formData.get("identifier"), password: formData.get("password") });
  if (!parsed.success) return { ok: false, error: "Verifique os campos", fields: fieldErrors(parsed.error) };
  const { identifier, password } = parsed.data;

  const ip = await clientIp();
  if (!rateLimit(`login:${ip}`, 20, 10 * 60_000) || !rateLimit(`login:${identifier.toLowerCase()}`, 8, 10 * 60_000)) {
    return { ok: false, error: "Muitas tentativas. Aguarde alguns minutos e tente novamente." };
  }

  // Nome de usuário → e-mail (resolvido no servidor; o e-mail não é exposto)
  let email = identifier.toLowerCase();
  if (!identifier.includes("@")) {
    const admin = createAdminClient();
    const { data } = await admin.from("profiles").select("email").eq("username", identifier.toLowerCase()).maybeSingle();
    if (!data?.email) return { ok: false, error: "Usuário/e-mail ou senha incorretos" };
    email = data.email;
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    if (error?.code === "email_not_confirmed") {
      return { ok: false, error: "Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada." };
    }
    if (error?.status === 429 || error?.code === "over_request_rate_limit") {
      console.warn("[signin] limite de tentativas do Supabase Auth atingido");
      return { ok: false, error: "Muitas tentativas de login agora. Aguarde alguns minutos e tente novamente." };
    }
    if (error && error.code !== "invalid_credentials") console.warn("[signin]", error.status, error.code, error.message);
    return { ok: false, error: "Usuário/e-mail ou senha incorretos" };
  }

  const { data: profile } = await supabase.from("profiles").select("role").eq("id", data.user.id).maybeSingle();
  const fallback = profile?.role === "admin" ? "/admin" : "/conta";
  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next"), fallback));
}

// ---------------------------------------------------------------- CADASTRO
export async function signUpAction(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: "Verifique os campos destacados", fields: fieldErrors(parsed.error) };
  const d = parsed.data;

  const ip = await clientIp();
  if (!rateLimit(`signup:${ip}`, 6, 60 * 60_000)) return { ok: false, error: "Muitos cadastros a partir desta rede. Tente mais tarde." };

  const admin = createAdminClient();
  const { data: taken } = await admin.from("profiles").select("id").eq("username", d.username).maybeSingle();
  if (taken) return { ok: false, error: "Este nome de usuário já está em uso", fields: { username: "Escolha outro nome de usuário" } };

  const metadata = { username: d.username, full_name: d.fullName || null, phone: d.phone };

  if (isEmailConfigured()) {
    // Gera o link de confirmação e envia pelo Brevo com a identidade da loja
    const { data, error } = await admin.auth.admin.generateLink({
      type: "signup",
      email: d.email,
      password: d.password,
      options: { data: metadata, redirectTo: `${SITE_URL}/conta` },
    });
    if (error) {
      if (/already.*registered|exists/i.test(error.message)) {
        return { ok: false, error: "Este e-mail já está cadastrado", fields: { email: "Use outro e-mail ou recupere sua senha" } };
      }
      console.error("[signup]", error.message);
      return { ok: false, error: "Não foi possível criar a conta agora. Tente novamente." };
    }
    const url = `${SITE_URL}/auth/confirm?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=signup&next=/conta`;
    const sent = await sendEmail({ email: d.email, name: d.fullName || d.username }, "Confirme seu cadastro na Prime Tech", emails.confirmSignup(d.fullName || d.username, url));
    if (!sent.ok) {
      await admin.auth.admin.deleteUser(data.user.id).catch(() => {});
      return { ok: false, error: "Não conseguimos enviar o e-mail de confirmação. Tente novamente em instantes." };
    }
    return { ok: true, message: `Enviamos um link de confirmação para ${d.email}. Abra o e-mail para ativar sua conta.` };
  }

  // Sem Brevo: usa o envio de e-mail configurado no próprio Supabase Auth
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: d.email,
    password: d.password,
    options: { data: metadata, emailRedirectTo: `${SITE_URL}/auth/callback?next=/conta` },
  });
  if (error) {
    if (/already/i.test(error.message)) return { ok: false, error: "Este e-mail já está cadastrado" };
    return { ok: false, error: "Não foi possível criar a conta agora. Tente novamente." };
  }
  if (data.session) {
    revalidatePath("/", "layout");
    redirect("/conta?bemvindo=1");
  }
  return { ok: true, message: `Enviamos um link de confirmação para ${d.email}.` };
}

// ---------------------------------------------------------------- SAIR
export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/");
}

// ---------------------------------------------------------------- ESQUECI A SENHA
export async function forgotPasswordAction(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = forgotSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { ok: false, error: "Informe um e-mail válido", fields: fieldErrors(parsed.error) };
  const ip = await clientIp();
  if (!rateLimit(`forgot:${ip}`, 5, 15 * 60_000)) return { ok: false, error: "Muitas solicitações. Aguarde alguns minutos." };

  const generic: ActionResult = {
    ok: true,
    message: "Se existir uma conta com este e-mail, você receberá um link para criar uma nova senha.",
  };
  const email = parsed.data.email;

  if (isEmailConfigured()) {
    const admin = createAdminClient();
    const { data: profile } = await admin.from("profiles").select("username, full_name").eq("email", email).maybeSingle();
    if (!profile) return generic; // não revela se o e-mail existe
    const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email });
    if (error || !data?.properties?.hashed_token) return generic;
    const url = `${SITE_URL}/auth/confirm?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=recovery&next=/redefinir-senha`;
    await sendEmail({ email, name: profile.full_name || profile.username }, "Redefinição de senha — Prime Tech", emails.resetPassword(profile.full_name || profile.username, url));
    return generic;
  }

  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${SITE_URL}/auth/callback?next=/redefinir-senha` });
  return generic;
}

// ---------------------------------------------------------------- NOVA SENHA
export async function resetPasswordAction(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = resetSchema.safeParse({ password: formData.get("password"), confirmPassword: formData.get("confirmPassword") });
  if (!parsed.success) return { ok: false, error: "Verifique os campos", fields: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Link expirado. Solicite a redefinição novamente." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (/different from the old/i.test(error.message)) return { ok: false, error: "A nova senha precisa ser diferente da anterior" };
    return { ok: false, error: "Não foi possível alterar a senha. Solicite um novo link." };
  }
  return { ok: true, message: "Senha alterada com sucesso!" };
}

// ---------------------------------------------------------------- PERFIL
export async function updateProfileAction(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const { user } = await getSession();
  if (!user) return { ok: false, error: "Entre novamente para continuar" };
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { ok: false, error: "Verifique os campos", fields: fieldErrors(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ username: parsed.data.username, full_name: parsed.data.fullName || null, phone: parsed.data.phone })
    .eq("id", user.id);
  if (error) {
    if (error.code === "23505") return { ok: false, error: "Nome de usuário em uso", fields: { username: "Escolha outro" } };
    return { ok: false, error: "Não foi possível salvar" };
  }
  revalidatePath("/conta");
  return { ok: true, message: "Dados atualizados" };
}

export async function updatePreferencesAction(prefs: { pushEnabled: boolean; topics: Topic[] }): Promise<ActionResult> {
  const { user } = await getSession();
  if (!user) return { ok: false, error: "Entre novamente para continuar" };
  const topics = prefs.topics.filter((t) => ["promocoes", "novidades", "avisos"].includes(t));
  const supabase = await createClient();
  const { error } = await supabase
    .from("notification_preferences")
    .upsert({ user_id: user.id, push_enabled: prefs.pushEnabled, topics }, { onConflict: "user_id" });
  if (error) return { ok: false, error: "Não foi possível salvar as preferências" };
  // aplica os tópicos às inscrições dos dispositivos desta conta
  await createAdminClient().from("push_subscriptions").update({ topics }).eq("user_id", user.id);
  return { ok: true, message: "Preferências salvas" };
}
