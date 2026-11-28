import type { Metadata } from "next";
import { CartView } from "@/components/cart/cart-view";
import { getSettings } from "@/lib/data";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Carrinho", robots: { index: false } };

export default async function CartPage() {
  const [settings, { profile }] = await Promise.all([getSettings(), getSession()]);
  return (
    <div className="container-pt pt-6 md:pt-10">
      <header className="mb-6">
        <p className="eyebrow">Seu pedido</p>
        <h1 className="display mt-1 text-5xl font-bold">Carrinho</h1>
      </header>
      <CartView
        settings={{ whatsapp_number: settings.whatsapp_number, whatsapp_link: settings.whatsapp_link }}
        customerName={profile?.full_name || profile?.username || ""}
        loggedIn={!!profile}
      />
    </div>
  );
}
