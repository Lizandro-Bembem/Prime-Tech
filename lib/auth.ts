import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { Profile } from "@/lib/types";

export interface Session {
  user: User | null;
  profile: Profile | null;
}

/** Usuário e perfil atuais (validados no Supabase Auth). Memorizado por requisição. */
export const getSession = cache(async (): Promise<Session> => {
  if (!isSupabaseConfigured) return { user: null, profile: null };
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { user: null, profile: null };
  const { data: profile } = await supabase
    .from("profiles")
    .select("id, username, full_name, email, phone, role, is_primary_admin, created_at")
    .eq("id", user.id)
    .maybeSingle();
  return { user, profile: (profile as Profile) ?? null };
});

export async function requireUser(next = "/conta"): Promise<Required<{ user: User; profile: Profile }>> {
  const s = await getSession();
  if (!s.user || !s.profile) redirect(`/entrar?next=${encodeURIComponent(next)}`);
  return { user: s.user, profile: s.profile };
}

/** Para páginas do painel: redireciona quem não é administrador. */
export async function requireAdminPage() {
  const s = await getSession();
  if (!s.user || !s.profile) redirect("/entrar?next=/admin");
  if (s.profile.role !== "admin") redirect("/?acesso=negado");
  return { user: s.user, profile: s.profile };
}

export class AuthError extends Error {}

/** Para server actions / rotas: lança erro se não for administrador. */
export async function assertAdmin() {
  const s = await getSession();
  if (!s.user || !s.profile || s.profile.role !== "admin") throw new AuthError("Acesso restrito a administradores");
  return { user: s.user, profile: s.profile };
}

export async function assertPrimaryAdmin() {
  const s = await assertAdmin();
  if (!s.profile.is_primary_admin) throw new AuthError("Somente o administrador principal pode fazer isso");
  return s;
}
