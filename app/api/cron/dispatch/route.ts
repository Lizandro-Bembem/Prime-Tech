import { NextResponse, type NextRequest } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/server-env";
import { revalidateTag } from "next/cache";
import { dispatchDue } from "@/lib/dispatch";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function authorized(req: NextRequest): boolean {
  const secret = serverEnv.cronSecret;
  if (!secret || secret.length < 16) return false;
  const header = req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const a = Buffer.from(token);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Chamado pelo agendador do backend (pg_cron + pg_net no Supabase, ou outro cron)
 * a cada minuto. Envia as notificações cujo horário chegou.
 */
async function handle(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  const report = await dispatchDue();
  if (report.sent > 0) revalidateTag("dispatches"); // novos avisos aparecem na página de notificações
  return NextResponse.json(report, { status: report.errors.length ? 207 : 200 });
}

export const POST = handle;
export const GET = handle;
