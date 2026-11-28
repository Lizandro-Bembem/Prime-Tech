import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { computeNextRun, type ScheduleRule } from "@/lib/schedule";
import { sendPushBatch, isPushConfigured, type PushTarget } from "@/lib/push";
import type { ScheduleRow, Topic } from "@/lib/types";

/** Envios atrasados mais que isso (ex.: servidor fora do ar) são pulados. */
const GRACE_MS = 6 * 60 * 60 * 1000;

export function ruleFromRow(s: Pick<ScheduleRow, "schedule_type" | "start_date" | "send_time" | "weekdays" | "interval_days" | "end_date" | "timezone">): ScheduleRule {
  return {
    type: s.schedule_type,
    startDate: s.start_date,
    sendTime: s.send_time.slice(0, 5),
    weekdays: s.weekdays,
    intervalDays: s.interval_days,
    endDate: s.end_date,
    timezone: s.timezone,
  };
}

interface NotificationContent {
  id: string;
  title: string;
  body: string;
  image_url: string | null;
  link_url: string | null;
  topic: Topic;
}

/** Envia uma notificação para todos os destinatários do tópico e registra no histórico. */
async function deliver(db: ReturnType<typeof createAdminClient>, n: NotificationContent, now: Date) {
  let targets: PushTarget[] = [];
  if (isPushConfigured()) {
    const { data } = await db.rpc("push_targets", { p_topic: n.topic });
    targets = (data ?? []) as PushTarget[];
  }
  const outcomes = await sendPushBatch(targets, { title: n.title, body: n.body, image: n.image_url, url: n.link_url, tag: `pt-${n.id}` });
  const delivered = outcomes.filter((o) => o.ok).length;
  const gone = outcomes.filter((o) => !o.ok && o.gone).map((o) => o.id);
  if (gone.length) await db.from("push_subscriptions").delete().in("id", gone);
  await db.from("notification_dispatches").insert({
    notification_id: n.id,
    title: n.title,
    body: n.body,
    image_url: n.image_url,
    link_url: n.link_url,
    topic: n.topic,
    sent_at: now.toISOString(),
    recipients: targets.length,
    delivered,
    failed: targets.length - delivered,
  });
  return { recipients: targets.length, delivered, removed: gone.length };
}

/** Envio imediato (botão "Enviar agora" do painel). Não altera o agendamento. */
export async function sendNotificationNow(notificationId: string) {
  const db = createAdminClient();
  const { data: n, error } = await db
    .from("notifications")
    .select("id, title, body, image_url, link_url, topic")
    .eq("id", notificationId)
    .single();
  if (error || !n) throw new Error("Notificação não encontrada");
  const r = await deliver(db, n as NotificationContent, new Date());
  return { recipients: r.recipients, delivered: r.delivered };
}

export interface DispatchReport {
  claimed: number;
  sent: number;
  skippedLate: number;
  delivered: number;
  failed: number;
  removedSubscriptions: number;
  errors: string[];
}

/**
 * Processa as notificações vencidas: reserva (sem duplicidade), envia Web Push
 * para quem autorizou, registra no histórico e calcula o próximo envio.
 */
export async function dispatchDue(now = new Date()): Promise<DispatchReport> {
  const report: DispatchReport = { claimed: 0, sent: 0, skippedLate: 0, delivered: 0, failed: 0, removedSubscriptions: 0, errors: [] };
  const db = createAdminClient();

  const { data: claimed, error } = await db.rpc("claim_due_notifications", { p_limit: 20 });
  if (error) {
    report.errors.push(error.message);
    return report;
  }
  const schedules = (claimed ?? []) as ScheduleRow[];
  report.claimed = schedules.length;

  for (const s of schedules) {
    try {
      const { data: n } = await db
        .from("notifications")
        .select("id, title, body, image_url, link_url, topic")
        .eq("id", s.notification_id)
        .single();
      if (!n) continue;

      const late = s.next_run_at ? now.getTime() - new Date(s.next_run_at).getTime() > GRACE_MS : false;

      if (!late) {
        const r = await deliver(db, n as NotificationContent, now);
        report.sent++;
        report.delivered += r.delivered;
        report.failed += r.recipients - r.delivered;
        report.removedSubscriptions += r.removed;
      } else {
        report.skippedLate++;
      }

      const next = computeNextRun(ruleFromRow(s), now);
      await db
        .from("notification_schedules")
        .update({
          next_run_at: next ? next.toISOString() : null,
          status: next ? "scheduled" : "completed",
          last_run_at: late ? s.last_run_at : now.toISOString(),
          run_count: late ? s.run_count : s.run_count + 1,
          locked_until: null,
        })
        .eq("notification_id", s.notification_id);
    } catch (e) {
      report.errors.push(`${s.notification_id}: ${(e as Error).message}`);
      await db.from("notification_schedules").update({ locked_until: null }).eq("notification_id", s.notification_id);
    }
  }
  return report;
}
