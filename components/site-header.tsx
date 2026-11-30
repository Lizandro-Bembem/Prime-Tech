"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "./icons";
import { Logo } from "./logo";
import { useCart } from "./cart-provider";
import { signOutAction } from "@/app/actions/auth";

export interface HeaderUser {
  username: string;
  name: string;
  isAdmin: boolean;
}

const NAV = [
  { href: "/", label: "Início" },
  { href: "/catalogo", label: "Catálogo" },
  { href: "/categorias", label: "Categorias" },
  { href: "/permutas", label: "Permutas" },
];

export function SiteHeader({ user, logoUrl }: { user: HeaderUser | null; logoUrl?: string | null }) {
  const pathname = usePathname();
  const router = useRouter();
  const { count } = useCart();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    setMenu(false);
    setSearch(false);
  }, [pathname]);
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => !menuRef.current?.contains(e.target as Node) && setMenu(false);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, [menu]);
  useEffect(() => {
    if (search) searchRef.current?.focus();
  }, [search]);

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname.startsWith(href));

  return (
    <header
      className={`sticky top-0 z-50 transition-colors duration-300 ${scrolled ? "border-b border-white/[0.06] bg-ink-950/[0.97] lg:bg-ink-950/80 lg:backdrop-blur-xl" : "bg-transparent"}`}
      style={{ paddingTop: "var(--safe-top)" }}
    >
      <div className="container-pt flex h-16 items-center gap-3">
        <Link href="/" className="mr-2 shrink-0" aria-label="Prime Tech — página inicial">
          <Logo logoUrl={logoUrl} compact />
        </Link>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Principal">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={isActive(n.href) ? "page" : undefined}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${isActive(n.href) ? "bg-white/[0.08] text-white" : "text-muted hover:text-white"}`}
            >
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <button className="btn btn-icon text-muted hover:text-white" onClick={() => setSearch((s) => !s)} aria-label="Pesquisar" aria-expanded={search}>
            <Icon name={search ? "x" : "search"} />
          </button>
          <Link href="/notificacoes" className="btn btn-icon text-muted hover:text-white" aria-label="Notificações">
            <Icon name="bell" />
          </Link>
          <Link href="/carrinho" className="btn btn-icon relative hidden text-muted hover:text-white lg:inline-flex" aria-label={`Carrinho (${count} itens)`}>
            <Icon name="cart" />
            {count > 0 && (
              <span className="absolute right-0.5 top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-brand-500 px-1 text-[0.65rem] font-bold text-white">
                {count > 99 ? "99+" : count}
              </span>
            )}
          </Link>

          {user ? (
            <div className="relative hidden lg:block" ref={menuRef}>
              <button
                className="ml-1 flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] py-1 pl-1 pr-3 text-sm font-semibold hover:bg-white/[0.08]"
                onClick={() => setMenu((m) => !m)}
                aria-expanded={menu}
                aria-haspopup="menu"
              >
                <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-brand-500 to-brand-800 text-xs font-bold uppercase">
                  {user.name.slice(0, 1)}
                </span>
                <span className="max-w-[120px] truncate">{user.name}</span>
                <Icon name="chevron-down" size={16} />
              </button>
              {menu && (
                <div role="menu" className="card absolute right-0 mt-2 w-56 animate-fade-up p-2">
                  <Link role="menuitem" href="/conta" className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm hover:bg-white/5">
                    <Icon name="user" size={18} /> Minha conta
                  </Link>
                  {user.isAdmin && (
                    <Link role="menuitem" href="/admin" className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm text-gold-300 hover:bg-white/5">
                      <Icon name="settings" size={18} /> Painel administrativo
                    </Link>
                  )}
                  <form action={signOutAction}>
                    <button role="menuitem" className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm text-brand-300 hover:bg-white/5">
                      <Icon name="logout" size={18} /> Sair
                    </button>
                  </form>
                </div>
              )}
            </div>
          ) : (
            <Link href="/entrar" className="btn btn-sm btn-primary ml-2 hidden lg:inline-flex">
              Entrar
            </Link>
          )}
        </div>
      </div>

      {search && (
        <div className="container-pt pb-3">
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              const q = new FormData(e.currentTarget).get("q")?.toString().trim() ?? "";
              router.push(`/catalogo${q ? `?q=${encodeURIComponent(q)}` : ""}`);
            }}
            className="relative animate-fade-up"
          >
            <Icon name="search" className="absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
            <input ref={searchRef} name="q" className="input pl-11" placeholder="Buscar por produto, marca ou categoria" maxLength={80} />
          </form>
        </div>
      )}
    </header>
  );
}
