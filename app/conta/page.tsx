import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { ProfileForm, PreferencesForm } from "@/components/account/account-forms";
import { InstallButton, PushToggle } from "@/components/app-cta";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { signOutAction } from "@/app/actions/auth";
import { formatPhone } from "@/lib/format";
import type { Topic } from "@/lib/types";

export const metadata: Metadata = { title: "Minha conta", robots: { index: false } };

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ bemvindo?: string }> }) {
  const { profile } = await requireUser("/conta");
  const sp = await searchParams;
  const supabase = await createClient();
  const [{ data: prefs }, { count: cartCount }, { data: trades }] = await Promise.all([
    supabase.from("notification_preferences").select("push_enabled, topics").eq("user_id", profile.id).maybeSingle(),
    supabase.from("cart_items").select("product_id", { count: "exact", head: true }).eq("user_id", profile.id),
    supabase.from("trade_requests").select("id, product, brand_model, status, created_at").eq("user_id", profile.id).order("created_at", { ascending: false }).limit(5),
  ]);

  return (
    <div className="container-pt pt-6 md:pt-10">
      {sp.bemvindo && (
        <div className="mb-6 flex items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4">
          <Icon name="sparkles" className="text-emerald-300" />
          <p>
            <b>Conta ativada!</b> Bem-vindo(a) à Prime Tech.
          </p>
        </div>
      )}
      <header className="mb-8 flex flex-wrap items-center gap-4">
        <span className="grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-800 text-2xl font-bold uppercase">
          {(profile.full_name || profile.username).slice(0, 1)}
        </span>
        <div className="flex-1">
          <p className="eyebrow">Minha conta</p>
          <h1 className="text-3xl font-extrabold">{profile.full_name || profile.username}</h1>
          <p className="text-sm text-muted">@{profile.username}</p>
        </div>
        {profile.role === "admin" && (
          <Link href="/admin" className="btn btn-gold">
            <Icon name="settings" size={18} /> Painel administrativo
          </Link>
        )}
      </header>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <section className="card p-5 md:p-7">
            <h2 className="mb-4 text-lg font-bold">Meus dados</h2>
            <ProfileForm username={profile.username} fullName={profile.full_name ?? ""} phone={formatPhone(profile.phone)} email={profile.email ?? ""} />
          </section>

          <section className="card p-5 md:p-7">
            <h2 className="mb-1 text-lg font-bold">Preferências de notificação</h2>
            <p className="mb-4 text-sm text-muted">Escolha o que você quer receber.</p>
            <PreferencesForm pushEnabled={prefs?.push_enabled ?? true} topics={(prefs?.topics as Topic[]) ?? ["promocoes", "novidades", "avisos"]} />
            <div className="mt-5 border-t border-white/[0.06] pt-5">
              <p className="mb-3 text-sm text-muted">Neste dispositivo:</p>
              <PushToggle />
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <Link href="/carrinho" className="card flex items-center gap-4 p-5 hover:border-white/15">
            <Icon name="cart" className="text-brand-400" />
            <span className="flex-1 font-semibold">Meu carrinho</span>
            <span className="badge badge-muted">{cartCount ?? 0} itens</span>
          </Link>
          <Link href="/notificacoes" className="card flex items-center gap-4 p-5 hover:border-white/15">
            <Icon name="bell" className="text-brand-400" />
            <span className="flex-1 font-semibold">Avisos e promoções</span>
            <Icon name="chevron-right" size={18} />
          </Link>
          {!!trades?.length && (
            <div className="card p-5">
              <h3 className="mb-3 font-semibold">Minhas propostas de permuta</h3>
              <ul className="space-y-2 text-sm">
                {trades.map((t) => (
                  <li key={t.id} className="flex items-center justify-between gap-2">
                    <span className="truncate text-muted">{t.brand_model}</span>
                    <span className={`badge ${t.status === "new" ? "badge-gold" : t.status === "contacted" ? "badge-green" : "badge-muted"}`}>
                      {t.status === "new" ? "Enviada" : t.status === "contacted" ? "Em contato" : "Finalizada"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="card space-y-3 p-5">
            <InstallButton className="w-full" />
            <Link href="/redefinir-senha" className="btn btn-ghost w-full">
              <Icon name="lock" size={18} /> Alterar senha
            </Link>
            <form action={signOutAction}>
              <button className="btn btn-danger w-full">
                <Icon name="logout" size={18} /> Sair da conta
              </button>
            </form>
          </div>
        </aside>
      </div>
    </div>
  );
}
