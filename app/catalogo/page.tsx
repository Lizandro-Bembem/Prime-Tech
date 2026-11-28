import type { Metadata } from "next";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { FilterBar } from "@/components/catalog/filter-bar";
import { CatalogShowcase } from "@/components/catalog/catalog-showcase";
import { Pagination } from "@/components/catalog/pagination";
import { ProductGrid } from "@/components/product/product-card";
import { SORT_OPTIONS, getBrands, getCategories, getCategoryCounts, getSettings, searchProducts, type SortKey } from "@/lib/data";

export const metadata: Metadata = {
  title: "Catálogo",
  description: "Todos os produtos da Prime Tech: celulares, fones, caixas de som, carregadores, smartwatches e acessórios.",
  alternates: { canonical: "/catalogo" },
};

type SP = Promise<Record<string, string | undefined>>;
const PER_PAGE = 24;

export default async function CatalogPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const sort = (SORT_OPTIONS.some((o) => o.value === sp.ordem) ? sp.ordem : "novidades") as SortKey;
  const page = Math.max(1, Number(sp.pagina) || 1);

  const [settings, categories, countsById, brands, { products, total }] = await Promise.all([
    getSettings(),
    getCategories(),
    getCategoryCounts(),
    getBrands(sp.categoria),
    searchProducts({ q: sp.q, category: sp.categoria, sort, brand: sp.marca, available: sp.disponivel === "1", page, perPage: PER_PAGE }),
  ]);
  const counts = Object.fromEntries(categories.map((c) => [c.slug, countsById[c.id] ?? 0]));
  const current = categories.find((c) => c.slug === sp.categoria);
  const showShowcase = !sp.q && page === 1;

  return (
    <div className="container-pt pt-6 md:pt-10">
      <header className="mb-6">
        <p className="eyebrow">Prime Tech</p>
        <h1 className="display mt-1 text-5xl font-bold md:text-6xl">{current ? current.name : "Catálogo"}</h1>
        <p className="mt-2 text-muted">{current?.description ?? "Escolha, adicione ao carrinho e finalize pelo WhatsApp."}</p>
      </header>

      {showShowcase && (
        <div className="mb-10">
          <Suspense>
            <CatalogShowcase counts={counts} />
          </Suspense>
        </div>
      )}

      <div id="resultados" className="scroll-mt-24">
        <Suspense>
          <FilterBar categories={categories} brands={brands} sortOptions={SORT_OPTIONS} total={total} />
        </Suspense>

        <div className="mt-6">
          {products.length ? (
            <ProductGrid products={products} settings={settings} />
          ) : (
            <div className="card p-10 text-center">
              <Icon name="search" size={40} className="mx-auto text-subtle" />
              <p className="mt-3 font-semibold">Nenhum produto encontrado</p>
              <p className="mt-1 text-sm text-muted">Tente outra busca ou remova alguns filtros.</p>
            </div>
          )}
        </div>
        <Pagination page={page} totalPages={Math.ceil(total / PER_PAGE)} basePath="/catalogo" params={sp} />
      </div>
    </div>
  );
}
