import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

export async function audit(actorId: string, action: string, targetId?: string | null, details: Record<string, unknown> = {}) {
  try {
    await createAdminClient().from("admin_audit_log").insert({ actor_id: actorId, action, target_id: targetId ?? null, details });
  } catch (e) {
    console.error("[audit]", e);
  }
}

export function errorMessage(e: unknown, fallback = "Ocorreu um erro. Tente novamente."): string {
  if (e && typeof e === "object" && "message" in e && typeof (e as Error).message === "string") {
    const m = (e as Error).message;
    if (/Acesso restrito|Somente o administrador/.test(m)) return m;
  }
  return fallback;
}
