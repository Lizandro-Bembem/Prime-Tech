import Link from "next/link";
import { AdminHeader, StatCard } from "@/components/admin/ui";
import { Icon } from "@/components/icons";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSettings } from "@/lib/data";
import { isEmailConfigured } from "@/lib/email";
import { isPushConfigured } from "@/lib/push";
import { serverEnv } from "@/lib/server-env";
import { formatDateTime } from "@/lib/format";
import { describeSchedule } from "@/lib/schedule";
import { ruleFromRow } from "@/lib/dispatch";
import type { ScheduleRow } from "@/lib/types";

export const metadata = { title: "Visão geral" };

export default async function AdminHome() {
  const supabase = await createClient();
  const db = createAdminClient();
  const [products, active, outOfStock, featured, customers, subs, newTrades, upcoming, settings] = await Promise.all([
    supabase.from("products").select("id", { count: "exact", head: true }),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("active", true),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("stock_status", "out_of_stock"),
    supabase.from("products").select("id", { count: "exact", head: true }).eq("featured", true),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("role", "customer"),
    db.from("push_subscriptions").select("id", { count: "exact", head: true }),
    supabase.from("trade_requests").select("id", { count: "exact", head: true }).eq("status", "new"),
    supabase
      .from("notification_schedules")
      .select("*, notification:notifications(title)")
      .eq("status", "scheduled")
      .order("next_run_at", { ascending: true })
      .limit(5),
    getSettings(),
  ]);

  const checklist = [
    { ok: !!settings.whatsapp_number, label: "Número do WhatsApp da loja (para pedidos com mensagem automática)", href: "/admin/configuracoes" },
    { ok: !!settings.opening_hours, label: "Horário de funcionamento", href: "/admin/configuracoes" },
    { ok: (products.count ?? 0) > 0, label: "Cadastrar os primeiros produtos", href: "/admin/produtos/novo" },
    { ok: isEmailConfigured(), label: "Brevo (BREVO_API_KEY e BREVO_SENDER_EMAIL) para e-mails de cadastro e senha", href: null },
    { ok: isPushConfigured(), label: "Chaves VAPID para notificações push (npm run vapid)", href: null },
    { ok: serverEnv.cronSecret.length >= 16, label: "CRON_SECRET + agendador pg_cron no Supabase", href: null },
  ];
  const pending = checklist.filter((c) => !c.ok);

  return (
    <>
      <AdminHeader
        title="Visão geral"
        subtitle="Gerencie produtos, notificações e administradores da Prime Tech."
        action={
          <Link href="/admin/produtos/novo" className="btn btn-primary">
            <Icon name="plus" size={18} /> Novo produto
          </Link>
        }
      />

      {pending.length > 0 && (
        <section className="card mb-6 border-gold-500/30 p-5">
          <h2 className="flex items-center gap-2 font-bold text-gold-300">
            <Icon name="alert" size={18} /> Configuração pendente
          </h2>
          <ul className="mt-3 space-y-2 text-sm">
            {checklist.map((c) => (
              <li key={c.label} className="flex items-start gap-2">
                <Icon name={c.ok ? "check" : "x"} size={16} className={`mt-0.5 shrink-0 ${c.ok ? "text-emerald-400" : "text-brand-400"}`} />
                {c.href && !c.ok ? (
                  <Link href={c.href} className="text-white underline decoration-white/30 underline-offset-4 hover:decoration-gold-400">
                    {c.label}
                  </Link>
                ) : (
                  <span className={c.ok ? "text-subtle line-through" : "text-muted"}>{c.label}</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label={`produtos (${active.count ?? 0} ativos)`} value={products.count ?? 0} icon="box" href="/admin/produtos" />
        <StatCard label="em destaque" value={featured.count ?? 0} icon="star" tone="gold" href="/admin/produtos?filtro=destaque" />
        <StatCard label="esgotados" value={outOfStock.count ?? 0} icon="alert" href="/admin/produtos?filtro=esgotado" />
        <StatCard label="permutas novas" value={newTrades.count ?? 0} icon="swap" tone="gold" href="/admin/permutas" />
        <StatCard label="clientes cadastrados" value={customers.count ?? 0} icon="users" tone="green" />
        <StatCard label="dispositivos com push" value={subs.count ?? 0} icon="bell" tone="green" href="/admin/notificacoes" />
      </div>

      <section className="card mt-6 p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-bold">Próximas notificações</h2>
          <Link href="/admin/notificacoes/nova" className="btn btn-sm btn-ghost">
            <Icon name="plus" size={16} /> Adicionar notificação
          </Link>
        </div>
        {upcoming.data?.length ? (
          <ul className="divide-y divide-white/5">
            {(upcoming.data as (ScheduleRow & { notification: { title: string } | null })[]).map((s) => (
              <li key={s.notification_id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <Link href={`/admin/notificacoes/${s.notification_id}`} className="font-semibold hover:text-gold-300">
                    {s.notification?.title}
                  </Link>
                  <p className="text-xs text-subtle">{describeSchedule(ruleFromRow(s))}</p>
                </div>
                <span className="badge badge-gold">
                  <Icon name="clock" size={12} /> {s.next_run_at ? formatDateTime(s.next_run_at) : "—"}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Nenhuma notificação programada.</p>
        )}
      </section>
    </>
  );
}
