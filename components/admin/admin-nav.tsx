"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { signOutAction } from "@/app/actions/auth";

const ITEMS = [
  { href: "/admin", label: "Visão geral", short: "Painel", icon: "grid" },
  { href: "/admin/produtos", label: "Produtos", short: "Produtos", icon: "box" },
  { href: "/admin/notificacoes", label: "Notificações", short: "Avisos", icon: "bell" },
  { href: "/admin/permutas", label: "Permutas", short: "Permutas", icon: "swap" },
  { href: "/admin/categorias", label: "Categorias", short: "Categorias", icon: "layers" },
  { href: "/admin/administradores", label: "Administradores", short: "Admins", icon: "users" },
  { href: "/admin/configuracoes", label: "Configurações", short: "Ajustes", icon: "settings" },
];

const isActive = (pathname: string, href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

/** Menu lateral do painel (computador). */
export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Painel" className="flex flex-col gap-1">
      {ITEMS.map((i) => (
        <Link
          key={i.href}
          href={i.href}
          aria-current={isActive(pathname, i.href) ? "page" : undefined}
          className={`flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
            isActive(pathname, i.href) ? "bg-gradient-to-r from-brand-600 to-brand-800 text-white shadow-[var(--shadow-glow)]" : "text-muted hover:bg-white/5 hover:text-white"
          }`}
        >
          <Icon name={i.icon} size={18} /> {i.label}
        </Link>
      ))}
    </nav>
  );
}

/** Barra inferior do painel no celular, com "Mais" para as seções restantes. */
export function AdminTabBar() {
  const pathname = usePathname();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [pathname]);

  const main = ITEMS.slice(0, 4);
  const rest = ITEMS.slice(4);
  const restActive = rest.some((i) => isActive(pathname, i.href));

  return (
    <>
      {more && (
        <div className="fixed inset-0 z-[55] lg:hidden" role="dialog" aria-modal="true" aria-label="Mais opções do painel">
          <button className="absolute inset-0 bg-black/60 backdrop-blur-sm" aria-label="Fechar" onClick={() => setMore(false)} />
          <div
            className="absolute inset-x-0 animate-fade-up rounded-t-3xl border-t border-white/10 bg-ink-850 p-3"
            style={{ bottom: "calc(var(--tabbar-h) + var(--safe-bottom))" }}
          >
            <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-white/15" />
            <ul className="grid gap-1">
              {rest.map((i) => (
                <li key={i.href}>
                  <Link
                    href={i.href}
                    aria-current={isActive(pathname, i.href) ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-xl px-4 py-3.5 font-semibold ${isActive(pathname, i.href) ? "bg-brand-500/15 text-white" : "text-muted"}`}
                  >
                    <Icon name={i.icon} size={20} className={isActive(pathname, i.href) ? "text-brand-400" : ""} /> {i.label}
                  </Link>
                </li>
              ))}
              <li className="my-1 border-t border-white/[0.06]" />
              <li>
                <Link href="/" className="flex items-center gap-3 rounded-xl px-4 py-3.5 font-semibold text-muted">
                  <Icon name="home" size={20} /> Ver a loja
                </Link>
              </li>
              <li>
                <form action={signOutAction}>
                  <button className="flex w-full items-center gap-3 rounded-xl px-4 py-3.5 text-left font-semibold text-brand-300">
                    <Icon name="logout" size={20} /> Sair
                  </button>
                </form>
              </li>
            </ul>
          </div>
        </div>
      )}
      <nav
        aria-label="Navegação do painel"
        className="fixed inset-x-0 bottom-0 z-[56] border-t border-white/[0.07] bg-ink-950/95 backdrop-blur-xl lg:hidden"
        style={{ paddingBottom: "var(--safe-bottom)" }}
      >
        <ul className="mx-auto grid h-[var(--tabbar-h)] max-w-lg grid-cols-5">
          {main.map((t) => {
            const on = isActive(pathname, t.href);
            return (
              <li key={t.href}>
                <Link
                  href={t.href}
                  aria-current={on ? "page" : undefined}
                  className={`relative flex h-full flex-col items-center justify-center gap-1 text-[0.68rem] font-semibold ${on ? "text-white" : "text-subtle"}`}
                >
                  {on && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-brand-500" />}
                  <Icon name={t.icon} size={22} className={on ? "text-brand-400" : ""} />
                  {t.short}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              onClick={() => setMore((m) => !m)}
              aria-expanded={more}
              className={`relative flex h-full w-full flex-col items-center justify-center gap-1 text-[0.68rem] font-semibold ${more || restActive ? "text-white" : "text-subtle"}`}
            >
              {restActive && !more && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-brand-500" />}
              <Icon name={more ? "x" : "menu"} size={22} className={restActive ? "text-brand-400" : ""} />
              Mais
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
