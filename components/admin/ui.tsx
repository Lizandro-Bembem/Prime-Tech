import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";

export function AdminHeader({ title, subtitle, action, back }: { title: string; subtitle?: string; action?: ReactNode; back?: string }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {back && (
          <Link href={back} className="mb-2 inline-flex items-center gap-1 text-sm text-subtle hover:text-white">
            <Icon name="chevron-left" size={16} /> Voltar
          </Link>
        )}
        <h1 className="display text-4xl font-bold">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function StatCard({ label, value, icon, href, tone = "red" }: { label: string; value: ReactNode; icon: string; href?: string; tone?: "red" | "gold" | "green" }) {
  const toneCls = tone === "gold" ? "bg-gold-500/15 text-gold-400" : tone === "green" ? "bg-emerald-500/15 text-emerald-400" : "bg-brand-500/15 text-brand-400";
  const body = (
    <div className="card flex items-center gap-4 p-5 transition hover:border-white/15">
      <span className={`grid h-12 w-12 place-items-center rounded-2xl ${toneCls}`}>
        <Icon name={icon} size={22} />
      </span>
      <div>
        <p className="text-2xl font-extrabold">{value}</p>
        <p className="text-sm text-muted">{label}</p>
      </div>
    </div>
  );
  return href ? <Link href={href}>{body}</Link> : body;
}
