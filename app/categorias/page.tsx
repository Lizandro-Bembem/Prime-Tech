import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { getCategories, getCategoryCounts } from "@/lib/data";

export const metadata: Metadata = {
  title: "Categorias",
  description: "Encontre produtos por tipo: celulares, fones de ouvido, caixas de som, carregadores, smartwatches e acessórios.",
  alternates: { canonical: "/categorias" },
};

export default async function CategoriesPage() {
  const [categories, counts] = await Promise.all([getCategories(), getCategoryCounts()]);
  return (
    <div className="container-pt pt-6 md:pt-10">
      <header className="mb-8">
        <p className="eyebrow">Navegue por tipo</p>
        <h1 className="display mt-1 text-5xl font-bold md:text-6xl">Categorias</h1>
        <p className="mt-2 text-muted">Escolha uma categoria para ver os produtos com filtros de marca, preço e disponibilidade.</p>
      </header>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
        {categories.map((c, i) => (
          <Link
            key={c.id}
            href={`/categorias/${c.slug}`}
            className="card group relative flex min-h-[170px] animate-fade-up flex-col justify-between overflow-hidden p-5 transition hover:-translate-y-1 hover:border-brand-500/40"
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <div aria-hidden className="absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[radial-gradient(closest-side,rgb(194_18_28/.3),transparent)]" />
            <span className="relative grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-800 text-white shadow-lg">
              <Icon name={c.icon} size={28} />
            </span>
            <div className="relative mt-4">
              <h2 className="display text-2xl font-semibold">{c.name}</h2>
              <p className="mt-1 line-clamp-2 text-xs text-muted">{c.description}</p>
              <p className="mt-3 flex items-center gap-1 text-sm font-semibold text-gold-400">
                {counts[c.id] ?? 0} {(counts[c.id] ?? 0) === 1 ? "produto" : "produtos"} <Icon name="arrow-right" size={16} className="transition group-hover:translate-x-1" />
              </p>
            </div>
          </Link>
        ))}
      </div>
      {!categories.length && <p className="card p-8 text-center text-muted">Nenhuma categoria cadastrada.</p>}
    </div>
  );
}
