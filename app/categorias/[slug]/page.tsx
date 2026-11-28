import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { FilterBar } from "@/components/catalog/filter-bar";
import { Pagination } from "@/components/catalog/pagination";
import { ProductGrid } from "@/components/product/product-card";
import { SORT_OPTIONS, getBrands, getCategories, getSettings, searchProducts, type SortKey } from "@/lib/data";

type Params = Promise<{ slug: string }>;
type SP = Promise<Record<string, string | undefined>>;
const PER_PAGE = 24;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const cat = (await getCategories()).find((c) => c.slug === slug);
  if (!cat) return { title: "Categoria não encontrada" };
  return {
    title: cat.name,
    description: cat.description ?? `${cat.name} na Prime Tech, com preço justo e pedido pelo WhatsApp.`,
    alternates: { canonical: `/categorias/${cat.slug}` },
  };
}

export default async function CategoryPage({ params, searchParams }: { params: Params; searchParams: SP }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const categories = await getCategories();
  const cat = categories.find((c) => c.slug === slug);
  if (!cat) notFound();
  const sort = (SORT_OPTIONS.some((o) => o.value === sp.ordem) ? sp.ordem : "novidades") as SortKey;
  const page = Math.max(1, Number(sp.pagina) || 1);
  const [settings, brands, { products, total }] = await Promise.all([
    getSettings(),
    getBrands(slug),
    searchProducts({ q: sp.q, category: slug, sort, brand: sp.marca, available: sp.disponivel === "1", page, perPage: PER_PAGE }),
  ]);

  return (
    <div className="container-pt pt-6 md:pt-10">
      <nav aria-label="Trilha" className="mb-4 flex items-center gap-1 text-sm text-subtle">
        <Link href="/categorias" className="hover:text-white">
          Categorias
        </Link>
        <Icon name="chevron-right" size={14} /> <span className="text-muted">{cat.name}</span>
      </nav>
      <header className="mb-6 flex items-center gap-4">
        <span className="grid h-16 w-16 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-800 shadow-lg">
          <Icon name={cat.icon} size={30} />
        </span>
        <div>
          <h1 className="display text-4xl font-bold md:text-5xl">{cat.name}</h1>
          {cat.description && <p className="mt-1 text-muted">{cat.description}</p>}
        </div>
      </header>

      <div className="no-scrollbar -mx-4 mb-5 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
        {categories.map((c) => (
          <Link key={c.slug} href={`/categorias/${c.slug}`} className="chip" aria-current={c.slug === slug ? "true" : undefined}>
            <Icon name={c.icon} size={16} /> {c.name}
          </Link>
        ))}
      </div>

      <Suspense>
        <FilterBar categories={categories} brands={brands} sortOptions={SORT_OPTIONS} total={total} lockedCategory={slug} />
      </Suspense>
      <div className="mt-6">
        {products.length ? (
          <ProductGrid products={products} settings={settings} />
        ) : (
          <div className="card p-10 text-center">
            <Icon name={cat.icon} size={40} className="mx-auto text-subtle" />
            <p className="mt-3 font-semibold">Nenhum produto nesta categoria no momento</p>
            <Link href="/catalogo" className="btn btn-ghost mt-5">
              Ver catálogo completo
            </Link>
          </div>
        )}
      </div>
      <Pagination page={page} totalPages={Math.ceil(total / PER_PAGE)} basePath={`/categorias/${slug}`} params={sp} />
    </div>
  );
}
