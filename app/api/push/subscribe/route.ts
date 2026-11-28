import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSession } from "@/lib/auth";
import { clientIp, rateLimit } from "@/lib/rate-limit";

const TOPICS = ["promocoes", "novidades", "avisos"] as const;

const bodySchema = z.object({
  subscription: z.object({
    endpoint: z.url().refine((u) => u.startsWith("https://"), "endpoint inválido").pipe(z.string().max(1000)),
    keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }),
  }),
  topics: z.array(z.enum(TOPICS)).max(3).optional(),
  replaces: z.string().max(1000).nullable().optional(),
});

/** Registra (ou atualiza) a inscrição Web Push deste dispositivo. */
export async function POST(req: NextRequest) {
  if (!rateLimit(`push:${await clientIp()}`, 30, 60 * 60_000)) {
    return NextResponse.json({ error: "Muitas requisições" }, { status: 429 });
  }
  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Inscrição inválida" }, { status: 400 });
  const { subscription, topics, replaces } = parsed.data;
  const { user } = await getSession();
  const db = createAdminClient();

  let finalTopics: string[] | undefined = topics;
  if (user) {
    const { data: prefs } = await db.from("notification_preferences").select("topics").eq("user_id", user.id).maybeSingle();
    if (!finalTopics && prefs?.topics) finalTopics = prefs.topics as string[];
  }

  if (replaces) await db.from("push_subscriptions").delete().eq("endpoint", replaces);

  const row: Record<string, unknown> = {
    endpoint: subscription.endpoint,
    p256dh: subscription.keys.p256dh,
    auth: subscription.keys.auth,
    user_agent: req.headers.get("user-agent")?.slice(0, 300) ?? null,
    last_seen_at: new Date().toISOString(),
  };
  if (user) row.user_id = user.id;
  if (finalTopics) row.topics = finalTopics;

  const { error } = await db.from("push_subscriptions").upsert(row, { onConflict: "endpoint" });
  if (error) {
    console.error("[push/subscribe]", error.message);
    return NextResponse.json({ error: "Falha ao salvar" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

/** Remove a inscrição deste dispositivo. */
export async function DELETE(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { endpoint?: string } | null;
  if (!body?.endpoint || typeof body.endpoint !== "string") return NextResponse.json({ error: "endpoint ausente" }, { status: 400 });
  // Só quem possui o endpoint (segredo gerado pelo navegador) consegue removê-lo
  await createAdminClient().from("push_subscriptions").delete().eq("endpoint", body.endpoint);
  return NextResponse.json({ ok: true });
}
