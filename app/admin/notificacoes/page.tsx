import Link from "next/link";
import { AdminHeader } from "@/components/admin/ui";
import { DispatchDelete, NotificationActions } from "@/components/admin/notification-actions";
import { Icon } from "@/components/icons";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { describeSchedule } from "@/lib/schedule";
import { ruleFromRow } from "@/lib/dispatch";
import { formatDateTime } from "@/lib/format";
import { isPushConfigured } from "@/lib/push";
import type { Dispatch, NotificationRow, ScheduleRow } from "@/lib/types";

export const metadata = { title: "Notificações" };

const STATUS: Record<string, { l: string; cls: string }> = {
  scheduled: { l: "Programada", cls: "badge-green" },
  paused: { l: "Pausada", cls: "badge-gold" },
  completed: { l: "Concluída", cls: "badge-muted" },
  cancelled: { l: "Cancelada", cls: "badge-red" },
};

export default async function AdminNotifications({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const { aba } = await searchParams;
  const tab = aba === "historico" ? "historico" : "programadas";
  const supabase = await createClient();
  const [{ data: rows }, { data: dispatches }, { count: devices }] = await Promise.all([
    supabase
      .from("notifications")
      .select("*, schedule:notification_schedules(*)")
      .order("created_at", { ascending: false })
      .limit(200),
    supabase.from("notification_dispatches").select("*").order("sent_at", { ascending: false }).limit(100),
    createAdminClient().from("push_subscriptions").select("id", { count: "exact", head: true }),
  ]);

  const all = ((rows ?? []) as (NotificationRow & { schedule: ScheduleRow | ScheduleRow[] | null })[]).map((n) => ({
    ...n,
    schedule: Array.isArray(n.schedule) ? n.schedule[0] ?? null : n.schedule,
  }));
  const active = all
    .filter((n) => n.schedule && (n.schedule.status === "scheduled" || n.schedule.status === "paused"))
    .sort((a, b) => (a.schedule!.next_run_at ?? "9").localeCompare(b.schedule!.next_run_at ?? "9"));
  const finished = all.filter((n) => !n.schedule || n.schedule.status === "completed" || n.schedule.status === "cancelled");

  return (
    <>
      <AdminHeader
        title="Notificações"
        subtitle={`${devices ?? 0} dispositivo(s) inscrito(s) para receber notificações`}
        action={
          <Link href="/admin/notificacoes/nova" className="btn btn-primary">
            <Icon name="plus" size={18} /> Adicionar notificação
          </Link>
        }
      />
      {!isPushConfigured() && (
        <p className="card mb-5 border-gold-500/30 p-4 text-sm text-gold-200">
          <Icon name="alert" size={16} className="mr-1 inline" /> As chaves VAPID não estão configuradas: as notificações serão registradas no histórico, mas
          não chegarão aos celulares. Rode <code className="rounded bg-black/40 px-1.5">npm run vapid</code> e configure as variáveis.
        </p>
      )}

      <div className="mb-5 flex gap-2">
        <Link href="/admin/notificacoes" className="chip" aria-current={tab === "programadas" ? "true" : undefined}>
          Programadas ({active.length})
        </Link>
        <Link href="/admin/notificacoes?aba=historico" className="chip" aria-current={tab === "historico" ? "true" : undefined}>
          Histórico
        </Link>
      </div>

      {tab === "programadas" ? (
        active.length ? (
          <ul className="space-y-3">
            {active.map((n) => (
              <li key={n.id} className="card p-4 md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`badge ${STATUS[n.schedule!.status].cls}`}>{STATUS[n.schedule!.status].l}</span>
                      <span className="badge badge-muted">{n.topic}</span>
                    </div>
                    <h3 className="mt-2 font-bold">{n.title}</h3>
                    <p className="line-clamp-2 text-sm text-muted">{n.body}</p>
                    <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-subtle">
                      <span className="flex items-center gap-1">
                        <Icon name="calendar" size={14} /> {describeSchedule(ruleFromRow(n.schedule!))}
                      </span>
                      {n.schedule!.status === "scheduled" && n.schedule!.next_run_at && (
                        <span className="flex items-center gap-1 text-gold-300">
                          <Icon name="clock" size={14} /> Próximo: {formatDateTime(n.schedule!.next_run_at)}
                        </span>
                      )}
                      {n.schedule!.run_count > 0 && <span>{n.schedule!.run_count} envio(s)</span>}
                    </p>
                  </div>
                </div>
                <div className="mt-4">
                  <NotificationActions id={n.id} status={n.schedule!.status} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="card p-10 text-center">
            <Icon name="bell" size={40} className="mx-auto text-subtle" />
            <p className="mt-3 font-semibold">Nenhuma notificação programada</p>
            <Link href="/admin/notificacoes/nova" className="btn btn-primary mt-5">
              <Icon name="plus" size={18} /> Adicionar notificação
            </Link>
          </div>
        )
      ) : (
        <div className="space-y-8">
          <section>
            <h2 className="mb-3 font-bold">Envios realizados</h2>
            {dispatches?.length ? (
              <ul className="space-y-2">
                {(dispatches as Dispatch[]).map((d) => (
                  <li key={d.id} className="card flex items-center gap-3 p-4">
                    <Icon name="send" size={18} className="shrink-0 text-brand-400" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{d.title}</p>
                      <p className="text-xs text-subtle">
                        {formatDateTime(d.sent_at)} · entregue em {d.delivered} de {d.recipients} dispositivo(s)
                      </p>
                    </div>
                    <DispatchDelete id={d.id} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Nenhum envio ainda.</p>
            )}
          </section>
          {finished.length > 0 && (
            <section>
              <h2 className="mb-3 font-bold">Notificações encerradas</h2>
              <ul className="space-y-2">
                {finished.map((n) => (
                  <li key={n.id} className="card p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      {n.schedule && <span className={`badge ${STATUS[n.schedule.status].cls}`}>{STATUS[n.schedule.status].l}</span>}
                      <span className="font-semibold">{n.title}</span>
                    </div>
                    {n.schedule && <p className="mt-1 text-xs text-subtle">{describeSchedule(ruleFromRow(n.schedule))}</p>}
                    <div className="mt-3">
                      <NotificationActions id={n.id} status={n.schedule?.status ?? "completed"} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </>
  );
}
