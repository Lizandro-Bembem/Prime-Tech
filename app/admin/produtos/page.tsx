import Image from "next/image";
import Link from "next/link";
import { AdminHeader } from "@/components/admin/ui";
import { ProductRowActions } from "@/components/admin/product-row-actions";
import { Icon } from "@/components/icons";
import { createClient } from "@/lib/supabase/server";
import { PRODUCT_SELECT, asRows, normalizeProduct } from "@/lib/data";
import { formatBRL } from "@/lib/format";

export const metadata = { title: "Produtos" };

const FILTERS = [
  { v: "", l: "Todos" },
  { v: "destaque", l: "Destaques" },
  { v: "esgotado", l: "Esgotados" },
  { v: "inativo", l: "Ocultos" },
];

export default async function AdminProducts({ searchParams }: { searchParams: Promise<{ q?: string; filtro?: string }> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  let req = supabase.rpc("search_products", { p_query: sp.q || null, p_category: null, p_only_available: false }).select(PRODUCT_SELECT);
  if (sp.filtro === "destaque") req = req.eq("featured", true);
  if (sp.filtro === "esgotado") req = req.eq("stock_status", "out_of_stock");
  if (sp.filtro === "inativo") req = req.eq("active", false);
  const { data } = await req.order("created_at", { ascending: false }).limit(300);
  const products = asRows(data).map(normalizeProduct);

  return (
    <>
      <AdminHeader
        title="Produtos"
        subtitle={`${products.length} produto(s)`}
        action={
          <Link href="/admin/produtos/novo" className="btn btn-primary">
            <Icon name="plus" size={18} /> Adicionar produto
          </Link>
        }
      />
      <form className="mb-4 flex flex-wrap gap-2" role="search">
        <div className="relative min-w-[220px] flex-1">
          <Icon name="search" className="absolute left-4 top-1/2 -translate-y-1/2 text-subtle" />
          <input name="q" defaultValue={sp.q} placeholder="Buscar por nome, marca, modelo ou categoria" className="input pl-11" />
        </div>
        {sp.filtro && <input type="hidden" name="filtro" value={sp.filtro} />}
        <button className="btn btn-ghost">Buscar</button>
      </form>
      <div className="no-scrollbar mb-5 flex gap-2 overflow-x-auto">
        {FILTERS.map((f) => (
          <Link key={f.v} href={`/admin/produtos${f.v ? `?filtro=${f.v}` : ""}`} className="chip" aria-current={(sp.filtro ?? "") === f.v ? "true" : undefined}>
            {f.l}
          </Link>
        ))}
      </div>

      {products.length ? (
        <ul className="space-y-2">
          {products.map((p) => (
            <li key={p.id} className="card flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-ink-800">
                  {p.images?.[0] ? (
                    <Image src={p.images[0].url} alt="" fill sizes="64px" className="object-contain p-1" />
                  ) : (
                    <Icon name={p.category?.icon ?? "box"} size={26} className="m-auto mt-5 text-white/20" />
                  )}
                </div>
                <div className="min-w-0">
                  <Link href={`/admin/produtos/${p.id}`} className="line-clamp-1 font-semibold hover:text-gold-300">
                    {p.name}
                  </Link>
                  <p className="truncate text-xs text-subtle">
                    {[p.brand, p.model, p.category?.name].filter(Boolean).join(" · ") || "Sem categoria"}
                  </p>
                  <p className="mt-0.5 text-sm font-bold">
                    {formatBRL(p.price)}
                    {!p.active && <span className="badge badge-muted ml-2 align-middle">Oculto</span>}
                  </p>
                </div>
              </div>
              <ProductRowActions id={p.id} name={p.name} featured={p.featured} active={p.active} stock={p.stock_status} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="card p-10 text-center">
          <Icon name="box" size={40} className="mx-auto text-subtle" />
          <p className="mt-3 font-semibold">Nenhum produto encontrado</p>
          <Link href="/admin/produtos/novo" className="btn btn-primary mt-5">
            <Icon name="plus" size={18} /> Adicionar produto
          </Link>
        </div>
      )}
    </>
  );
}
