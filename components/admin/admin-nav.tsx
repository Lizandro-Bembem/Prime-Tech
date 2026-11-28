"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "@/components/icons";

const ITEMS = [
  { href: "/admin", label: "Visão geral", icon: "grid" },
  { href: "/admin/produtos", label: "Produtos", icon: "box" },
  { href: "/admin/categorias", label: "Categorias", icon: "layers" },
  { href: "/admin/notificacoes", label: "Notificações", icon: "bell" },
  { href: "/admin/permutas", label: "Permutas", icon: "swap" },
  { href: "/admin/administradores", label: "Administradores", icon: "users" },
  { href: "/admin/configuracoes", label: "Configurações", icon: "settings" },
];

export function AdminNav() {
  const pathname = usePathname();
  const active = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));
  return (
    <nav aria-label="Painel" className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:px-0">
      {ITEMS.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={active(i.href) ? "page" : undefined}
          className={`flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
            active(i.href) ? "bg-gradient-to-r from-brand-600 to-brand-800 text-white shadow-[var(--shadow-glow)]" : "text-muted hover:bg-white/5 hover:text-white"
          }`}
        >
          <Icon name={i.icon} size={18} /> {i.label}
        </Link>
      ))}
    </nav>
  );
}
