"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./icons";
import { useCart } from "./cart-provider";

/** Navegação inferior estilo app nativo (celular/tablet). */
export function TabBar({ loggedIn, isAdmin }: { loggedIn: boolean; isAdmin: boolean }) {
  const pathname = usePathname();
  const { count } = useCart();
  if (pathname.startsWith("/admin")) return null;

  const tabs = [
    { href: "/", label: "Início", icon: "home" },
    { href: "/catalogo", label: "Catálogo", icon: "grid" },
    { href: "/permutas", label: "Permutas", icon: "swap" },
    { href: "/carrinho", label: "Carrinho", icon: "cart", badge: count },
    loggedIn
      ? isAdmin
        ? { href: "/conta", label: "Conta", icon: "user" }
        : { href: "/conta", label: "Conta", icon: "user" }
      : { href: "/entrar", label: "Entrar", icon: "user" },
  ];
  const active = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <nav
      aria-label="Navegação do app"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-white/[0.07] bg-ink-950/90 backdrop-blur-xl lg:hidden"
      style={{ paddingBottom: "var(--safe-bottom)" }}
    >
      <ul className="mx-auto grid h-[var(--tabbar-h)] max-w-lg grid-cols-5">
        {tabs.map((t) => {
          const on = active(t.href);
          return (
            <li key={t.href}>
              <Link
                href={t.href}
                aria-current={on ? "page" : undefined}
                className={`relative flex h-full flex-col items-center justify-center gap-1 text-[0.68rem] font-semibold transition-colors ${on ? "text-white" : "text-subtle"}`}
              >
                {on && <span className="absolute top-0 h-0.5 w-8 rounded-full bg-brand-500" />}
                <span className="relative">
                  <Icon name={t.icon} size={22} className={on ? "text-brand-400" : ""} />
                  {!!t.badge && t.badge > 0 && (
                    <span className="absolute -right-2.5 -top-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand-500 px-1 text-[0.6rem] font-bold text-white">
                      {t.badge > 99 ? "99+" : t.badge}
                    </span>
                  )}
                </span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
