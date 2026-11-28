import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { Gallery } from "@/components/product/gallery";
import { AddToCartButton, BuyWhatsAppButton } from "@/components/product/cart-buttons";
import { ProductGrid, StockBadge } from "@/components/product/product-card";
import { getProductBySlug, getRelatedProducts, getSettings } from "@/lib/data";
import { getSession } from "@/lib/auth";
import { formatBRL } from "@/lib/format";
import { SITE_URL } from "@/lib/env";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) return { title: "Produto não encontrado" };
  const description = (p.description || `${p.name}${p.brand ? ` ${p.brand}` : ""} por ${formatBRL(p.price)} na Prime Tech.`).slice(0, 160);
  const image = p.images?.[0]?.url;
  return {
    title: p.name,
    description,
    alternates: { canonical: `/produto/${p.slug}` },
    openGraph: { title: p.name, description, images: image ? [{ url: image }] : undefined, type: "website" },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const [product, settings, { profile }] = await Promise.all([getProductBySlug(slug), getSettings(), getSession()]);
  if (!product) notFound();
  const related = await getRelatedProducts(product);
  const soldOut = product.stock_status === "out_of_stock";
  const url = `${SITE_URL}/produto/${product.slug}`;
  const discount =
    product.compare_at_price && product.compare_at_price > product.price ? Math.round((1 - product.price / product.compare_at_price) * 100) : 0;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.description ?? undefined,
    brand: product.brand ? { "@type": "Brand", name: product.brand } : undefined,
    model: product.model ?? undefined,
    category: product.category?.name,
    image: product.images?.map((i) => i.url),
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "BRL",
      price: product.price.toFixed(2),
      availability:
        product.stock_status === "out_of_stock"
          ? "https://schema.org/OutOfStock"
          : product.stock_status === "on_order"
            ? "https://schema.org/PreOrder"
            : "https://schema.org/InStock",
      seller: { "@type": "Organization", name: settings.store_name },
    },
  };

  return (
    <div className="container-pt pt-4 md:pt-8">
      <nav aria-label="Trilha" className="mb-5 flex flex-wrap items-center gap-1 text-sm text-subtle">
        <Link href="/catalogo" className="hover:text-white">
          Catálogo
        </Link>
        {product.category && (
          <>
            <Icon name="chevron-right" size={14} />
            <Link href={`/categorias/${product.category.slug}`} className="hover:text-white">
              {product.category.name}
            </Link>
          </>
        )}
        <Icon name="chevron-right" size={14} /> <span className="line-clamp-1 text-muted">{product.name}</span>
      </nav>

      {!product.active && (
        <div className="mb-4 rounded-xl border border-gold-500/40 bg-gold-500/10 px-4 py-3 text-sm text-gold-300">
          Este produto está <b>inativo</b> e só é visível para administradores.
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <Gallery images={product.images ?? []} name={product.name} icon={product.category?.icon} />

        <div className="flex flex-col">
          <div className="flex flex-wrap items-center gap-2">
            {product.brand && <span className="text-xs font-bold uppercase tracking-[0.18em] text-gold-400">{product.brand}</span>}
            {product.featured && <span className="badge badge-gold">★ Destaque</span>}
            <StockBadge status={product.stock_status} />
          </div>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight md:text-4xl">{product.name}</h1>
          {product.model && <p className="mt-1 text-sm text-subtle">Modelo: {product.model}</p>}

          <div className="mt-5 flex items-end gap-3">
            <p className="text-4xl font-extrabold tracking-tight">{formatBRL(product.price)}</p>
            {discount > 0 && (
              <>
                <p className="pb-1 text-subtle line-through">{formatBRL(product.compare_at_price)}</p>
                <span className="badge mb-1.5 bg-brand-500 text-white">-{discount}%</span>
              </>
            )}
          </div>

          <div className="mt-6 space-y-3">
            <BuyWhatsAppButton
              settings={settings}
              disabled={soldOut}
              customerName={profile?.full_name || profile?.username || ""}
              product={{ name: product.name, brand: product.brand, price: product.price, url, code: product.model }}
            />
            <AddToCartButton productId={product.id} name={product.name} disabled={soldOut} withQuantity />
            {soldOut && <p className="text-sm text-brand-300">Produto esgotado no momento. Fale com a loja para saber da reposição.</p>}
          </div>

          <ul className="mt-6 grid grid-cols-3 gap-2 text-center text-xs text-muted">
            <li className="card p-3">
              <Icon name="shield" className="mx-auto mb-1 text-brand-400" /> Garantia
            </li>
            <li className="card p-3">
              <Icon name="map-pin" className="mx-auto mb-1 text-brand-400" /> Retire na loja
            </li>
            <li className="card p-3">
              <Icon name="swap" className="mx-auto mb-1 text-brand-400" /> Aceitamos permuta
            </li>
          </ul>

          {product.description && (
            <section className="mt-8">
              <h2 className="eyebrow mb-2">Descrição</h2>
              <p className="whitespace-pre-line leading-relaxed text-muted">{product.description}</p>
            </section>
          )}

          {product.specs.length > 0 && (
            <section className="mt-8">
              <h2 className="eyebrow mb-3">Especificações</h2>
              <dl className="card divide-y divide-white/5 overflow-hidden">
                {product.specs.map((s, i) => (
                  <div key={i} className="grid grid-cols-[minmax(110px,40%)_1fr] gap-3 px-4 py-3 text-sm">
                    <dt className="text-subtle">{s.label}</dt>
                    <dd className="font-medium">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}

          {product.additional_info && (
            <section className="mt-8">
              <h2 className="eyebrow mb-2">Informações adicionais</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted">{product.additional_info}</p>
            </section>
          )}

          {profile?.role === "admin" && (
            <Link href={`/admin/produtos/${product.id}`} className="btn btn-sm btn-ghost mt-8 self-start">
              <Icon name="edit" size={16} /> Editar no painel
            </Link>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="section-title mb-5">Você também pode gostar</h2>
          <ProductGrid products={related} settings={settings} />
        </section>
      )}

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
    </div>
  );
}
