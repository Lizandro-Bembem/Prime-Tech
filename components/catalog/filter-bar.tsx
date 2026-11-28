"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Icon } from "@/components/icons";

interface Props {
  categories: { slug: string; name: string; icon: string }[];
  brands: string[];
  sortOptions: { value: string; label: string }[];
  total: number;
  /** quando definido, a categoria é fixa (página de categoria) */
  lockedCategory?: string;
}

export function FilterBar({ categories, brands, sortOptions, total, lockedCategory }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(params.get("q") ?? "");
  const first = useRef(true);

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null || v === "") next.delete(k);
      else next.set(k, v);
    }
    next.delete("pagina");
    const qs = next.toString();
    start(() => router.replace(`${pathname}${qs ? `?${qs}` : ""}`, { scroll: false }));
  };

  // busca com atraso enquanto digita
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const id = setTimeout(() => {
      if ((params.get("q") ?? "") !== q.trim()) update({ q: q.trim() || null });
    }, 380);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  useEffect(() => {
    const v = params.get("q") ?? "";
    setQ((cur) => (cur.trim() === v ? cur : v));
  }, [params]);

  const category = lockedCategory ?? params.get("categoria") ?? "";
  const sort = params.get("ordem") ?? "novidades";
  const brand = params.get("marca") ?? "";
  const available = params.get("disponivel") === "1";
  const hasFilters = !!(params.get("q") || (!lockedCategory && params.get("categoria")) || brand || available || params.get("ordem"));

  return (
    <div className="space-y-3" aria-busy={pending}>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && update({ q: q.trim() || null })}
            placeholder="Buscar por nome, marca ou categoria"
            className="input pl-11"
            aria-label="Buscar produtos"
            maxLength={80}
          />
        </div>
        <label className="sr-only" htmlFor="ordem">
          Ordenar por
        </label>
        <select id="ordem" className="input !w-auto min-w-[9.5rem]" value={sort} onChange={(e) => update({ ordem: e.target.value === "novidades" ? null : e.target.value })}>
          {sortOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      {!lockedCategory && (
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="Categorias">
          <button className="chip" aria-pressed={!category} onClick={() => update({ categoria: null })}>
            Todos
          </button>
          {categories.map((c) => (
            <button key={c.slug} className="chip" aria-pressed={category === c.slug} onClick={() => update({ categoria: category === c.slug ? null : c.slug })}>
              <Icon name={c.icon} size={16} /> {c.name}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {brands.length > 0 && (
          <>
            <label className="sr-only" htmlFor="marca">
              Marca
            </label>
            <select id="marca" className="input !min-h-[38px] !w-auto !rounded-full !py-1 text-sm" value={brand} onChange={(e) => update({ marca: e.target.value || null })}>
              <option value="">Todas as marcas</option>
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </>
        )}
        <button className="chip" aria-pressed={available} onClick={() => update({ disponivel: available ? null : "1" })}>
          <Icon name="check" size={16} /> Só disponíveis
        </button>
        {hasFilters && (
          <button
            className="chip text-brand-300"
            onClick={() => {
              setQ("");
              start(() => router.replace(pathname, { scroll: false }));
            }}
          >
            <Icon name="x" size={16} /> Limpar filtros
          </button>
        )}
        <span className="ml-auto text-sm text-subtle" aria-live="polite">
          {pending ? "Atualizando…" : `${total} ${total === 1 ? "produto" : "produtos"}`}
        </span>
      </div>
    </div>
  );
}
