import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { Profile } from "@/lib/types";

export interface SessionUser {
  id: string;
  email?: string;
}

export interface Session {
  user: SessionUser | null;
  profile: Profile | null;
}

/**
 * Usuário e perfil atuais. Memorizado por requisição.
 * - Visitante sem cookie de sessão: nenhuma consulta ao Supabase.
 * - Logado: o token é validado LOCALMENTE pela assinatura (chaves ES256 publicadas
 *   pelo projeto), sem ida ao servidor de autenticação; o papel (admin/cliente)
 *   sempre vem do banco, protegido por RLS.
 */
export const getSession = cache(async (): Promise<Session> => {
  if (!isSupabaseConfigured) return { user: null, profile: null };
  const jar = await cookies();
  if (!jar.getAll().some((c) => c.name.startsWith("sb-") && c.name.includes("auth-token"))) return { user: null, profile: null };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return { user: null, profile: null };

  const { data: profile } = await supabase
    .from("profiles")
    .select("id, username, full_name, email, phone, role, is_primary_admin, created_at")
    .eq("id", claims.sub)
    .maybeSingle();
  return { user: { id: claims.sub, email: claims.email as string | undefined }, profile: (profile as Profile) ?? null };
});

export async function requireUser(next = "/conta"): Promise<{ user: SessionUser; profile: Profile }> {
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
