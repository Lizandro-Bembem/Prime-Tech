import Link from "next/link";
import type { Product, StoreSettings } from "@/lib/types";
import { formatBRL, STOCK_LABEL } from "@/lib/format";
import { SITE_URL } from "@/lib/env";
import { ProductImage } from "./product-image";
import { AddToCartButton, BuyWhatsAppButton } from "./cart-buttons";
import { Reveal } from "@/components/reveal";

export function StockBadge({ status }: { status: Product["stock_status"] }) {
  const cls =
    status === "in_stock" ? "badge-green" : status === "low_stock" ? "badge-gold" : status === "on_order" ? "badge-muted" : "badge-red";
  return <span className={`badge ${cls}`}>{STOCK_LABEL[status]}</span>;
}

export function ProductCard({
  product,
  settings,
  priority = false,
}: {
  product: Product;
  settings: Pick<StoreSettings, "whatsapp_number" | "whatsapp_link">;
  priority?: boolean;
}) {
  const img = product.images?.[0];
  const soldOut = product.stock_status === "out_of_stock";
  // Modelo aparece embaixo do nome (ex.: "iPhone 15 Pro Max" / "Pro Max")
  const showModel = !!product.model?.trim();
  const discount =
    product.compare_at_price && product.compare_at_price > product.price
      ? Math.round((1 - product.price / product.compare_at_price) * 100)
      : 0;

  return (
    <article className="card group relative flex flex-col overflow-hidden transition-transform duration-300 hover:-translate-y-1 hover:border-white/15 active:scale-[0.98]">
      <Link href={`/produto/${product.slug}`} className="absolute inset-0 z-10" aria-label={product.name} />
      <div className="relative aspect-square bg-gradient-to-b from-ink-800 to-ink-850">
        <ProductImage src={img?.url} alt={img?.alt || product.name} icon={product.category?.icon} priority={priority} />
        <div className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5">
          {product.featured && <span className="badge badge-gold">★ Destaque</span>}
          {discount > 0 && <span className="badge bg-brand-500 text-white">-{discount}%</span>}
        </div>
        {product.stock_status !== "in_stock" && (
          <div className="absolute bottom-2.5 left-2.5">
            <StockBadge status={product.stock_status} />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-0.5 p-3.5 md:p-4">
        {product.brand && <p className="truncate text-[0.68rem] font-bold uppercase tracking-[0.14em] text-gold-400/90">{product.brand}</p>}
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug md:text-[0.95rem]">{product.name}</h3>
        {showModel && <p className="truncate text-xs text-subtle">{product.model}</p>}
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div className="min-w-0 flex-1">
            {discount > 0 && <p className="text-xs text-subtle line-through">{formatBRL(product.compare_at_price)}</p>}
            <p className="text-[1.05rem] font-extrabold leading-tight tracking-tight text-white sm:text-lg md:text-xl">
              <span className="mr-0.5 text-[0.7em] font-bold text-white/70">R$</span>
              <span className="whitespace-nowrap">{formatBRL(product.price).replace(/^R\$\s?/, "")}</span>
            </p>
          </div>
          {/* carrinho em cima do WhatsApp: libera espaço para o preço */}
          <div className="relative z-20 flex shrink-0 flex-col gap-1.5">
            <AddToCartButton productId={product.id} name={product.name} disabled={soldOut} compact />
            <BuyWhatsAppButton
              compact
              disabled={soldOut}
              settings={settings}
              product={{ name: product.name, brand: product.brand, price: product.price, url: `${SITE_URL}/produto/${product.slug}`, code: product.model }}
            />
          </div>
        </div>
      </div>
    </article>
  );
}

export function ProductGrid({ products, settings }: { products: Product[]; settings: Pick<StoreSettings, "whatsapp_number" | "whatsapp_link"> }) {
  return (
    <Reveal stagger className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
      {products.map((p, i) => (
        <ProductCard key={p.id} product={p} settings={settings} priority={i < 4} />
      ))}
    </Reveal>
  );
}
