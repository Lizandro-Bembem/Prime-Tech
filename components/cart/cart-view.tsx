"use client";
import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { useCart } from "@/components/cart-provider";
import { useToast } from "@/components/toast";
import { getBrowserClient } from "@/lib/supabase/client";
import { formatBRL, STOCK_LABEL } from "@/lib/format";
import { buildOrderMessage, orderTotal, whatsappUrl } from "@/lib/whatsapp";
import { SITE_URL } from "@/lib/env";
import type { StockStatus } from "@/lib/types";

interface CartProduct {
  id: string;
  slug: string;
  name: string;
  brand: string | null;
  model: string | null;
  price: number;
  stock_status: StockStatus;
  images: { url: string; sort_order: number }[];
}

export function CartView({
  settings,
  customerName: initialName,
  loggedIn,
}: {
  settings: { whatsapp_number: string | null; whatsapp_link: string | null };
  customerName: string;
  loggedIn: boolean;
}) {
  const { items, ready, setQuantity, remove, clear } = useCart();
  const toast = useToast();
  const [products, setProducts] = useState<Record<string, CartProduct>>({});
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState(initialName);
  const [nameError, setNameError] = useState("");
  const [sent, setSent] = useState(false);

  const ids = useMemo(() => items.map((i) => i.productId).sort().join(","), [items]);

  useEffect(() => {
    if (!ready) return;
    const supabase = getBrowserClient();
    if (!ids || !supabase) {
      setLoading(false);
      return;
    }
    let cancel = false;
    supabase
      .from("products")
      .select("id, slug, name, brand, model, price, stock_status, images:product_images(url, sort_order)")
      .in("id", ids.split(","))
      .then(({ data }: { data: CartProduct[] | null }) => {
        if (cancel) return;
        const map: Record<string, CartProduct> = {};
        for (const p of data ?? []) map[p.id] = { ...p, price: Number(p.price) };
        setProducts(map);
        setLoading(false);
      });
    return () => {
      cancel = true;
    };
  }, [ids, ready]);

  const lines = items
    .map((i) => ({ item: i, product: products[i.productId] }))
    .filter((l) => !loading || l.product);
  const available = lines.filter((l) => l.product && l.product.stock_status !== "out_of_stock");
  const unavailable = lines.filter((l) => !l.product || l.product.stock_status === "out_of_stock");
  const orderLines = available.map(({ item, product }) => ({
    name: product!.name,
    brand: product!.brand,
    quantity: item.quantity,
    unitPrice: product!.price,
    url: `${SITE_URL}/produto/${product!.slug}`,
    code: product!.model,
  }));
  const total = orderTotal(orderLines);

  const checkout = async () => {
    if (name.trim().length < 2) {
      setNameError("Informe seu nome para a loja identificar o pedido");
      document.getElementById("cliente")?.focus();
      return;
    }
    setNameError("");
    const text = buildOrderMessage(name, orderLines);
    const link = whatsappUrl(settings, text);
    if (!link) {
      toast("O WhatsApp da loja ainda não foi configurado.", "error");
      return;
    }
    if (!link.prefilled) {
      await navigator.clipboard?.writeText(text).catch(() => {});
      toast("Mensagem do pedido copiada! Cole na conversa do WhatsApp.", "info");
    }
    window.open(link.url, "_blank", "noopener,noreferrer");
    setSent(true);
  };

  if (!ready || (loading && items.length > 0)) {
    return (
      <div className="space-y-3">
        {[0, 1].map((i) => (
          <div key={i} className="skeleton h-28 rounded-2xl" />
        ))}
      </div>
    );
  }

  if (!items.length) {
    return (
      <div className="card p-10 text-center">
        <Icon name="cart" size={44} className="mx-auto text-subtle" />
        <p className="mt-4 text-lg font-semibold">Seu carrinho está vazio</p>
        <p className="mt-1 text-sm text-muted">Explore o catálogo e adicione os produtos que você quer.</p>
        <Link href="/catalogo" className="btn btn-primary mt-6">
          Ver catálogo
        </Link>
      </div>
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px] lg:items-start">
      <ul className="space-y-3">
        {lines.map(({ item, product }) => {
          const out = !product || product.stock_status === "out_of_stock";
          const img = product?.images?.sort((a, b) => a.sort_order - b.sort_order)[0]?.url;
          return (
            <li key={item.productId} className={`card flex gap-3 p-3 md:gap-4 md:p-4 ${out ? "opacity-60" : ""}`}>
              <Link href={product ? `/produto/${product.slug}` : "#"} className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-ink-800">
                {img ? <Image src={img} alt="" fill sizes="96px" className="object-contain p-2" /> : <Icon name="box" size={32} className="m-auto mt-7 text-white/20" />}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    {product?.brand && <p className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-subtle">{product.brand}</p>}
                    <p className="line-clamp-2 font-semibold leading-snug">{product?.name ?? "Produto indisponível"}</p>
                    {out && <p className="mt-0.5 text-xs text-brand-300">{product ? STOCK_LABEL.out_of_stock : "Removido do catálogo"} — não entra no pedido</p>}
                  </div>
                  <button className="btn btn-icon !h-9 !min-h-9 !w-9 shrink-0 text-subtle hover:text-brand-400" onClick={() => remove(item.productId)} aria-label={`Remover ${product?.name ?? "item"}`}>
                    <Icon name="trash" size={18} />
                  </button>
                </div>
                <div className="mt-auto flex items-end justify-between gap-2 pt-2">
                  <div className="flex h-10 items-center rounded-xl border border-white/10 bg-white/[0.04]">
                    <button className="grid h-full w-10 place-items-center text-muted hover:text-white disabled:opacity-30" onClick={() => setQuantity(item.productId, item.quantity - 1)} disabled={item.quantity <= 1} aria-label="Diminuir">
                      <Icon name="minus" size={16} />
                    </button>
                    <span className="w-8 text-center font-bold tabular-nums">{item.quantity}</span>
                    <button className="grid h-full w-10 place-items-center text-muted hover:text-white disabled:opacity-30" onClick={() => setQuantity(item.productId, item.quantity + 1)} disabled={item.quantity >= 99} aria-label="Aumentar">
                      <Icon name="plus" size={16} />
                    </button>
                  </div>
                  {product && (
                    <div className="text-right">
                      {item.quantity > 1 && <p className="text-xs text-subtle">{formatBRL(product.price)} cada</p>}
                      <p className="text-lg font-extrabold">{formatBRL(product.price * item.quantity)}</p>
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
        <li>
          <button className="text-sm text-subtle hover:text-brand-300" onClick={() => confirm("Remover todos os itens do carrinho?") && clear()}>
            Esvaziar carrinho
          </button>
        </li>
      </ul>

      <aside className="card sticky top-24 space-y-4 p-5">
        <h2 className="text-lg font-bold">Resumo do pedido</h2>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between text-muted">
            <dt>Itens</dt>
            <dd>{orderLines.reduce((s, l) => s + l.quantity, 0)}</dd>
          </div>
          {unavailable.length > 0 && (
            <div className="flex justify-between text-brand-300">
              <dt>Indisponíveis</dt>
              <dd>{unavailable.length}</dd>
            </div>
          )}
          <div className="flex items-end justify-between border-t border-white/10 pt-3">
            <dt className="font-semibold">Total</dt>
            <dd className="text-2xl font-extrabold">{formatBRL(total)}</dd>
          </div>
        </dl>
        <div className="field">
          <label className="label" htmlFor="cliente">
            Seu nome
          </label>
          <input
            id="cliente"
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Como devemos te chamar?"
            maxLength={80}
            autoComplete="name"
            aria-invalid={!!nameError}
          />
          {nameError && <p className="field-error">{nameError}</p>}
        </div>
        <button className="btn btn-whatsapp w-full" onClick={checkout} disabled={!orderLines.length}>
          <Icon name="whatsapp" size={20} /> Finalizar pedido pelo WhatsApp
        </button>
        <p className="text-center text-xs text-subtle">O pagamento e a entrega são combinados diretamente com a loja no WhatsApp.</p>
        {sent && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm">
            <p>Pedido enviado para o WhatsApp da loja.</p>
            <button className="mt-2 font-semibold text-emerald-300 underline" onClick={() => { clear(); setSent(false); }}>
              Limpar carrinho
            </button>
          </div>
        )}
        {!loggedIn && (
          <p className="text-xs text-subtle">
            <Link href="/entrar?next=/carrinho" className="font-semibold text-gold-400">
              Entre na sua conta
            </Link>{" "}
            para salvar seu carrinho em todos os dispositivos.
          </p>
        )}
      </aside>
    </div>
  );
}
