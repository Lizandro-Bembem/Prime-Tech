"use client";
import { useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { useCart } from "@/components/cart-provider";
import { useToast } from "@/components/toast";
import { buildOrderMessage, whatsappUrl } from "@/lib/whatsapp";

export function AddToCartButton({
  productId,
  name,
  disabled,
  compact = false,
  withQuantity = false,
}: {
  productId: string;
  name: string;
  disabled?: boolean;
  compact?: boolean;
  withQuantity?: boolean;
}) {
  const { add } = useCart();
  const toast = useToast();
  const [qty, setQty] = useState(1);
  const [done, setDone] = useState(false);

  const onAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    add(productId, withQuantity ? qty : 1);
    setDone(true);
    setTimeout(() => setDone(false), 1400);
    toast(`${name} adicionado ao carrinho`, "success", {
      label: "Ver carrinho",
      onClick: () => (window.location.href = "/carrinho"),
    });
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={onAdd}
        disabled={disabled}
        className="btn btn-icon btn-ghost shrink-0 !h-10 !min-h-10 !w-10"
        aria-label={`Adicionar ${name} ao carrinho`}
        title="Adicionar ao carrinho"
      >
        <Icon name={done ? "check" : "cart"} size={18} className={done ? "text-emerald-400" : ""} />
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      {withQuantity && (
        <div className="flex h-[46px] items-center rounded-[0.85rem] border border-white/10 bg-white/[0.04]">
          <button type="button" className="grid h-full w-11 place-items-center text-muted hover:text-white" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Diminuir quantidade">
            <Icon name="minus" size={16} />
          </button>
          <span className="w-8 text-center font-bold tabular-nums" aria-live="polite">
            {qty}
          </span>
          <button type="button" className="grid h-full w-11 place-items-center text-muted hover:text-white" onClick={() => setQty((q) => Math.min(99, q + 1))} aria-label="Aumentar quantidade">
            <Icon name="plus" size={16} />
          </button>
        </div>
      )}
      <button type="button" onClick={onAdd} disabled={disabled} className="btn btn-ghost flex-1">
        <Icon name={done ? "check" : "cart"} size={18} />
        {done ? "Adicionado" : "Adicionar ao carrinho"}
      </button>
    </div>
  );
}

/** Compra direta de um produto pelo WhatsApp, com mensagem automática. */
export function BuyWhatsAppButton({
  product,
  settings,
  customerName = "",
  compact = false,
  disabled,
}: {
  product: { name: string; brand: string | null; price: number; url: string; code?: string | null };
  settings: { whatsapp_number: string | null; whatsapp_link: string | null };
  customerName?: string;
  compact?: boolean;
  disabled?: boolean;
}) {
  const toast = useToast();
  const onClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const text = buildOrderMessage(customerName, [
      { name: product.name, brand: product.brand, quantity: 1, unitPrice: product.price, url: product.url, code: product.code },
    ]);
    const link = whatsappUrl(settings, text);
    if (!link) {
      toast("O WhatsApp da loja ainda não foi configurado.", "error");
      return;
    }
    if (!link.prefilled) {
      await navigator.clipboard?.writeText(text).catch(() => {});
      toast("Mensagem copiada! Cole na conversa do WhatsApp.", "info");
    }
    window.open(link.url, "_blank", "noopener,noreferrer");
  };

  if (compact) {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={disabled}
        className="btn btn-icon shrink-0 !h-10 !min-h-10 !w-10 bg-[#25d366]/15 text-[#25d366] hover:bg-[#25d366]/25"
        aria-label={`Comprar ${product.name} pelo WhatsApp`}
        title="Comprar pelo WhatsApp"
      >
        <Icon name="whatsapp" size={18} />
      </button>
    );
  }
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="btn btn-whatsapp w-full">
      <Icon name="whatsapp" size={20} /> Comprar pelo WhatsApp
    </button>
  );
}

export function GoToCart() {
  const { count } = useCart();
  if (!count) return null;
  return (
    <Link href="/carrinho" className="btn btn-sm btn-ghost">
      <Icon name="cart" size={16} /> Carrinho ({count})
    </Link>
  );
}
