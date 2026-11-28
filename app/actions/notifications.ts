"use server";
import { revalidatePath, revalidateTag } from "next/cache";
import { assertAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { audit, errorMessage } from "@/lib/audit";
import { fieldErrors, notificationSchema } from "@/lib/validation";
import { computeNextRun, STORE_TIMEZONE, type ScheduleRule } from "@/lib/schedule";
import { ruleFromRow, sendNotificationNow } from "@/lib/dispatch";
import type { ActionResult, ScheduleRow } from "@/lib/types";

function refresh() {
  revalidateTag("dispatches");
  revalidatePath("/admin/notificacoes");
  revalidatePath("/admin");
  revalidatePath("/notificacoes");
}

export async function saveNotificationAction(id: string | null, input: unknown): Promise<ActionResult<{ id: string; nextRunAt: string }>> {
  try {
    const { user } = await assertAdmin();
    const parsed = notificationSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Verifique os campos destacados", fields: fieldErrors(parsed.error) };
    const d = parsed.data;

    const rule: ScheduleRule = {
      type: d.scheduleType,
      startDate: d.startDate,
      sendTime: d.sendTime.slice(0, 5),
      weekdays: d.scheduleType === "weekly" ? [...new Set(d.weekdays)].sort() : null,
      intervalDays: d.scheduleType === "interval" ? d.intervalDays : null,
      endDate: d.scheduleType === "once" ? null : d.endDate,
      timezone: STORE_TIMEZONE,
    };
    const next = computeNextRun(rule, new Date());
    if (!next) {
      return {
        ok: false,
        error: d.scheduleType === "once" ? "A data e o horário precisam estar no futuro" : "Não há envios futuros com essas datas",
        fields: { startDate: "Ajuste a data/horário" },
      };
    }

    const supabase = await createClient();
    const content = { title: d.title, body: d.body, image_url: d.imageUrl, link_url: d.linkUrl, topic: d.topic };
    let notificationId = id;
    if (id) {
      const { error } = await supabase.from("notifications").update(content).eq("id", id);
      if (error) throw error;
    } else {
      const { data, error } = await supabase.from("notifications").insert({ ...content, created_by: user.id }).select("id").single();
      if (error) throw error;
      notificationId = data.id;
    }
    const { error } = await supabase.from("notification_schedules").upsert(
      {
        notification_id: notificationId,
        schedule_type: rule.type,
        start_date: rule.startDate,
        send_time: rule.sendTime,
        weekdays: rule.weekdays,
        interval_days: rule.intervalDays,
        end_date: rule.endDate,
        timezone: STORE_TIMEZONE,
        status: "scheduled",
        next_run_at: next.toISOString(),
        locked_until: null,
      },
      { onConflict: "notification_id" },
    );
    if (error) throw error;

    await audit(user.id, id ? "notification.update" : "notification.create", notificationId, { title: d.title, schedule: rule.type });
    refresh();
    return { ok: true, message: "Notificação programada", data: { id: notificationId!, nextRunAt: next.toISOString() } };
  } catch (e) {
    console.error("[saveNotification]", e);
    return { ok: false, error: errorMessage(e, "Não foi possível salvar a notificação") };
  }
}

export async function setNotificationStatusAction(id: string, op: "pause" | "resume" | "cancel"): Promise<ActionResult> {
  try {
    const { user } = await assertAdmin();
    const supabase = await createClient();
    const { data: s } = await supabase.from("notification_schedules").select("*").eq("notification_id", id).maybeSingle();
    if (!s) return { ok: false, error: "Agendamento não encontrado" };
    let patch: Record<string, unknown>;
    if (op === "pause") patch = { status: "paused" };
    else if (op === "cancel") patch = { status: "cancelled", next_run_at: null };
    else {
      const next = computeNextRun(ruleFromRow(s as ScheduleRow), new Date());
      if (!next) return { ok: false, error: "Não há mais envios futuros para esta notificação. Edite as datas." };
      patch = { status: "scheduled", next_run_at: next.toISOString(), locked_until: null };
    }
    const { error } = await supabase.from("notification_schedules").update(patch).eq("notification_id", id);
    if (error) throw error;
    await audit(user.id, `notification.${op}`, id);
    refresh();
    return { ok: true, message: op === "pause" ? "Notificação pausada" : op === "cancel" ? "Notificação cancelada" : "Notificação retomada" };
  } catch (e) {
    return { ok: false, error: errorMessage(e, "Não foi possível alterar o status") };
  }
}

export async function deleteNotificationAction(id: string): Promise<ActionResult> {
  try {
    const { user } = await assertAdmin();
    const supabase = await createClient();
    const { error } = await supabase.from("notifications").delete().eq("id", id);
    if (error) throw error;
    await audit(user.id, "notification.delete", id);
    refresh();
    return { ok: true, message: "Notificação excluída" };
  } catch (e) {
    return { ok: false, error: errorMessage(e, "Não foi possível excluir") };
  }
}

export async function sendNowAction(id: string): Promise<ActionResult<{ recipients: number; delivered: number }>> {
  try {
    const { user } = await assertAdmin();
    const r = await sendNotificationNow(id);
    await audit(user.id, "notification.send_now", id, r);
    refresh();
    return { ok: true, message: `Enviada para ${r.delivered} de ${r.recipients} dispositivo(s)`, data: r };
  } catch (e) {
    console.error("[sendNow]", e);
    return { ok: false, error: errorMessage(e, "Não foi possível enviar agora") };
  }
}

export async function deleteDispatchAction(id: string): Promise<ActionResult> {
  try {
    const { user } = await assertAdmin();
    const supabase = await createClient();
    const { error } = await supabase.from("notification_dispatches").delete().eq("id", id);
    if (error) throw error;
    await audit(user.id, "dispatch.delete", id);
    refresh();
    return { ok: true, message: "Removida do histórico" };
  } catch (e) {
    return { ok: false, error: errorMessage(e, "Não foi possível remover") };
  }
}
