import type { Metadata } from "next";
import Link from "next/link";
import { AdminNav, AdminTabBar } from "@/components/admin/admin-nav";
import { Icon } from "@/components/icons";
import { requireAdminPage } from "@/lib/auth";

export const metadata: Metadata = { title: { default: "Painel", template: "%s | Painel Prime Tech" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireAdminPage();
  return (
    <div className="container-pt pt-3 lg:pt-8">
      {/* minmax(0,1fr): impede que conteúdos largos estiquem a coluna além da tela */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="hidden lg:sticky lg:top-24 lg:block lg:h-fit">
          <div className="mb-4 rounded-2xl border border-white/[0.07] bg-white/[0.03] p-4">
            <p className="text-xs text-subtle">Conectado como</p>
            <p className="truncate font-semibold">{profile.full_name || profile.username}</p>
            <span className={`badge mt-2 ${profile.is_primary_admin ? "badge-gold" : "badge-muted"}`}>
              {profile.is_primary_admin ? "Administrador principal" : "Administrador"}
            </span>
          </div>
          <AdminNav />
          <Link href="/" className="mt-4 flex items-center gap-2 px-3.5 text-sm text-subtle hover:text-white">
            <Icon name="arrow-right" size={16} className="rotate-180" /> Voltar à loja
          </Link>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
      <AdminTabBar />
    </div>
  );
}
