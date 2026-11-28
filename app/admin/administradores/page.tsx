import { AdminHeader } from "@/components/admin/ui";
import { CreateAdminForm, PromoteForm, RemoveAdminButton } from "@/components/admin/admin-forms";
import { Icon } from "@/components/icons";
import { requireAdminPage } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateTime, formatPhone } from "@/lib/format";
import type { Profile } from "@/lib/types";

export const metadata = { title: "Administradores" };

const ACTION_LABEL: Record<string, string> = {
  "admin.create": "criou o administrador",
  "admin.promote": "promoveu a administrador",
  "admin.revoke": "removeu o acesso de",
  "admin.bootstrap": "foi cadastrado como administrador principal",
};

export default async function AdminsPage() {
  const { profile: me } = await requireAdminPage();
  const supabase = await createClient();
  const [{ data: admins }, { data: log }] = await Promise.all([
    supabase.from("profiles").select("*").eq("role", "admin").order("is_primary_admin", { ascending: false }).order("created_at"),
    supabase
      .from("admin_audit_log")
      .select("id, action, target_id, details, created_at, actor:profiles!admin_audit_log_actor_id_fkey(username)")
      .like("action", "admin.%")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  const list = (admins as Profile[]) ?? [];

  return (
    <>
      <AdminHeader title="Administradores" subtitle={`${list.length} administrador(es) com acesso ao painel`} />

      <ul className="space-y-2">
        {list.map((a) => (
          <li key={a.id} className="card flex flex-wrap items-center gap-3 p-4">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-800 font-bold uppercase">
              {(a.full_name || a.username).slice(0, 1)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {a.full_name || a.username} {a.id === me.id && <span className="text-xs text-subtle">(você)</span>}
              </p>
              <p className="truncate text-xs text-subtle">
                @{a.username} · {a.email} {a.phone && `· ${formatPhone(a.phone)}`}
              </p>
            </div>
            {a.is_primary_admin ? (
              <span className="badge badge-gold">
                <Icon name="shield" size={12} /> Principal
              </span>
            ) : (
              me.is_primary_admin && a.id !== me.id && <RemoveAdminButton targetId={a.id} name={a.full_name || a.username} />
            )}
          </li>
        ))}
      </ul>

      {me.is_primary_admin ? (
        <div className="mt-8 space-y-6">
          <section className="card p-5 md:p-6">
            <h2 className="font-bold">Adicionar administrador</h2>
            <p className="mb-4 mt-1 text-sm text-muted">Cria uma nova conta com acesso ao painel. O novo administrador entra com o usuário ou e-mail e a senha definidos aqui.</p>
            <CreateAdminForm />
          </section>
          <section className="card p-5 md:p-6">
            <h2 className="font-bold">Promover conta existente</h2>
            <p className="mb-4 mt-1 text-sm text-muted">Concede acesso administrativo a um cliente já cadastrado.</p>
            <PromoteForm />
          </section>
        </div>
      ) : (
        <p className="card mt-8 p-5 text-sm text-muted">
          <Icon name="lock" size={16} className="mr-1 inline" /> Somente o administrador principal pode adicionar ou remover administradores.
        </p>
      )}

      {!!log?.length && (
        <section className="mt-8">
          <h2 className="mb-3 font-bold">Registro de alterações</h2>
          <ul className="card divide-y divide-white/5 text-sm">
            {(log as unknown as { id: number; action: string; details: { username?: string }; created_at: string; actor: { username: string } | null }[]).map((l) => (
              <li key={l.id} className="flex flex-wrap justify-between gap-2 px-4 py-3">
                <span>
                  <b>@{l.actor?.username ?? "sistema"}</b> {ACTION_LABEL[l.action] ?? l.action}
                  {l.action !== "admin.bootstrap" && <b> @{l.details?.username}</b>}
                </span>
                <time className="text-subtle">{formatDateTime(l.created_at)}</time>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
