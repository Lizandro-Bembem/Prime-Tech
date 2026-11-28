import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/icons";

export function AdminHeader({ title, subtitle, action, back }: { title: string; subtitle?: string; action?: ReactNode; back?: string }) {
  return (
    <header className="mb-5 md:mb-6">
      {back && (
        <Link href={back} className="mb-2 inline-flex min-h-9 items-center gap-1 text-sm text-subtle hover:text-white">
          <Icon name="chevron-left" size={16} /> Voltar
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="display text-3xl font-bold md:text-4xl">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
        </div>
        {action && <div className="w-full sm:w-auto [&>*]:w-full sm:[&>*]:w-auto">{action}</div>}
      </div>
    </header>
  );
}

export function StatCard({ label, value, icon, href, tone = "red" }: { label: string; value: ReactNode; icon: string; href?: string; tone?: "red" | "gold" | "green" }) {
  const toneCls = tone === "gold" ? "bg-gold-500/15 text-gold-400" : tone === "green" ? "bg-emerald-500/15 text-emerald-400" : "bg-brand-500/15 text-brand-400";
  const body = (
    <div className="card flex h-full flex-col gap-2 p-3.5 transition hover:border-white/15 sm:flex-row sm:items-center sm:gap-4 sm:p-5">
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl sm:h-12 sm:w-12 sm:rounded-2xl ${toneCls}`}>
        <Icon name={icon} size={20} />
      </span>
      <div className="min-w-0">
        <p className="text-xl font-extrabold leading-tight sm:text-2xl">{value}</p>
        <p className="text-xs leading-snug text-muted sm:text-sm">{label}</p>
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="block h-full">
      {body}
    </Link>
  ) : (
    body
  );
}
