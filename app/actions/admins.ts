"use server";
import { revalidatePath } from "next/cache";
import { assertPrimaryAdmin } from "@/lib/auth";
import { createAdminClient, verifyPassword } from "@/lib/supabase/admin";
import { audit, errorMessage } from "@/lib/audit";
import { emails, sendEmail } from "@/lib/email";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { adminCreateSchema, adminPromoteSchema, adminRemoveSchema, fieldErrors } from "@/lib/validation";
import type { ActionResult } from "@/lib/types";

async function confirmIdentity(email: string | null, password: string): Promise<boolean> {
  if (!email) return false;
  if (!rateLimit(`confirm:${email}:${await clientIp()}`, 6, 15 * 60_000)) return false;
  return verifyPassword(email, password);
}

/** Cria um novo administrador. Somente o administrador principal, com confirmação de senha. */
export async function createAdminAction(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const { profile } = await assertPrimaryAdmin();
    const parsed = adminCreateSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { ok: false, error: "Verifique os campos", fields: fieldErrors(parsed.error) };
    const d = parsed.data;

    if (!(await confirmIdentity(profile.email, d.confirmPrimaryPassword))) {
      return { ok: false, error: "Senha do administrador principal incorreta", fields: { confirmPrimaryPassword: "Senha incorreta" } };
    }

    const db = createAdminClient();
    const { data: taken } = await db.from("profiles").select("id").eq("username", d.username).maybeSingle();
    if (taken) return { ok: false, error: "Nome de usuário em uso", fields: { username: "Escolha outro" } };
    const { data: emailTaken } = await db.from("profiles").select("id").eq("email", d.email).maybeSingle();
    if (emailTaken) {
      return { ok: false, error: "Já existe uma conta com este e-mail. Use “Promover conta existente”.", fields: { email: "E-mail já cadastrado" } };
    }

    const { data: created, error } = await db.auth.admin.createUser({
      email: d.email,
      password: d.password,
      email_confirm: true,
      user_metadata: { username: d.username, full_name: d.fullName, phone: d.phone },
    });
    if (error || !created.user) throw error ?? new Error("Falha ao criar usuário");

    const { error: upErr } = await db
      .from("profiles")
      .update({ role: "admin", username: d.username, full_name: d.fullName, phone: d.phone })
      .eq("id", created.user.id);
    if (upErr) {
      await db.auth.admin.deleteUser(created.user.id).catch(() => {});
      throw upErr;
    }

    await audit(profile.id, "admin.create", created.user.id, { username: d.username, email: d.email });
    void sendEmail({ email: d.email, name: d.fullName }, "Acesso ao painel Prime Tech", emails.adminGranted(d.fullName, profile.full_name || profile.username));
    revalidatePath("/admin/administradores");
    return { ok: true, message: `${d.fullName} agora é administrador(a).` };
  } catch (e) {
    console.error("[createAdmin]", e);
    return { ok: false, error: errorMessage(e, "Não foi possível criar o administrador") };
  }
}

/** Concede acesso administrativo a uma conta de cliente existente. */
export async function promoteUserAction(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const { profile } = await assertPrimaryAdmin();
    const parsed = adminPromoteSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { ok: false, error: "Verifique os campos", fields: fieldErrors(parsed.error) };
    if (!(await confirmIdentity(profile.email, parsed.data.confirmPrimaryPassword))) {
      return { ok: false, error: "Senha do administrador principal incorreta", fields: { confirmPrimaryPassword: "Senha incorreta" } };
    }
    const id = parsed.data.identifier.toLowerCase();
    const db = createAdminClient();
    const { data: target } = await db
      .from("profiles")
      .select("id, username, full_name, email, role")
      .eq(id.includes("@") ? "email" : "username", id)
      .maybeSingle();
    if (!target) return { ok: false, error: "Conta não encontrada", fields: { identifier: "Verifique o usuário/e-mail" } };
    if (target.role === "admin") return { ok: false, error: "Esta conta já é administradora" };
    const { error } = await db.from("profiles").update({ role: "admin" }).eq("id", target.id);
    if (error) throw error;
    await audit(profile.id, "admin.promote", target.id, { username: target.username });
    if (target.email) void sendEmail({ email: target.email }, "Acesso ao painel Prime Tech", emails.adminGranted(target.full_name || target.username, profile.full_name || profile.username));
    revalidatePath("/admin/administradores");
    return { ok: true, message: `@${target.username} agora é administrador(a).` };
  } catch (e) {
    return { ok: false, error: errorMessage(e, "Não foi possível promover a conta") };
  }
}

/**
 * Remove o acesso administrativo (a conta vira conta comum, sem ser excluída).
 * Exige autorização de OUTRO administrador (o principal), confirmada com a senha dele.
 * O banco impede remover o administrador principal e o último administrador.
 */
export async function removeAdminAction(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const { profile } = await assertPrimaryAdmin();
    const parsed = adminRemoveSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { ok: false, error: "Confirme sua senha", fields: fieldErrors(parsed.error) };
    const { targetId, confirmPassword } = parsed.data;
    if (targetId === profile.id) return { ok: false, error: "Você não pode remover o seu próprio acesso" };

    const db = createAdminClient();
    const { data: target } = await db.from("profiles").select("id, username, full_name, email, role, is_primary_admin").eq("id", targetId).maybeSingle();
    if (!target || target.role !== "admin") return { ok: false, error: "Administrador não encontrado" };
    if (target.is_primary_admin) return { ok: false, error: "O administrador principal não pode ser removido" };

    const { count } = await db.from("profiles").select("id", { count: "exact", head: true }).eq("role", "admin");
    if ((count ?? 0) <= 1) return { ok: false, error: "A plataforma precisa ter pelo menos um administrador" };

    if (!(await confirmIdentity(profile.email, confirmPassword))) {
      return { ok: false, error: "Senha incorreta", fields: { confirmPassword: "Senha incorreta" } };
    }

    const { error } = await db.from("profiles").update({ role: "customer" }).eq("id", targetId);
    if (error) return { ok: false, error: error.message.includes("administrador") ? error.message : "Não foi possível remover o acesso" };

    await audit(profile.id, "admin.revoke", targetId, { username: target.username });
    if (target.email) void sendEmail({ email: target.email }, "Acesso administrativo removido", emails.adminRevoked(target.full_name || target.username));
    revalidatePath("/admin/administradores");
    return { ok: true, message: `Acesso de @${target.username} removido. A conta continua ativa como cliente.` };
  } catch (e) {
    return { ok: false, error: errorMessage(e, "Não foi possível remover o administrador") };
  }
}
