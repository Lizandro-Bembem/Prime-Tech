import { formatBRL, whatsappNumber } from "./format";

export interface OrderLine {
  name: string;
  brand?: string | null;
  model?: string | null;
  quantity: number;
  unitPrice: number;
  url?: string | null;
  code?: string | null;
}

export function orderTotal(lines: OrderLine[]): number {
  return Math.round(lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0) * 100) / 100;
}

export function buildOrderMessage(customerName: string, lines: OrderLine[]): string {
  const out: string[] = ["Olá! Gostaria de realizar um pedido.", ""];
  if (customerName.trim()) out.push(`Cliente: ${customerName.trim()}`, "");
  lines.forEach((l, i) => {
    const title = [l.name, l.brand && !l.name.toLowerCase().includes(l.brand.toLowerCase()) ? `(${l.brand})` : ""]
      .filter(Boolean)
      .join(" ");
    out.push(`${lines.length > 1 ? `${i + 1}) ` : ""}Produto: ${title}`);
    if (l.code) out.push(`Código: ${l.code}`);
    out.push(`Quantidade: ${l.quantity}`);
    out.push(`Valor: ${formatBRL(l.unitPrice)}${l.quantity > 1 ? ` (subtotal ${formatBRL(l.unitPrice * l.quantity)})` : ""}`);
    if (l.url) out.push(`Link: ${l.url}`);
    out.push("");
  });
  out.push(`Total: ${formatBRL(orderTotal(lines))}`, "", "Gostaria de mais informações sobre a compra.");
  return out.join("\n");
}

export interface TradeInfo {
  name: string;
  phone?: string | null;
  product: string;
  brandModel: string;
  condition: string;
  description?: string | null;
  desiredProduct?: string | null;
  photoUrls?: string[];
}

export const CONDITION_LABEL: Record<string, string> = {
  novo: "Novo (lacrado)",
  seminovo: "Seminovo (sem marcas de uso)",
  bom: "Bom (leves marcas de uso)",
  regular: "Regular (marcas visíveis)",
  com_defeito: "Com defeito",
};

export function buildTradeMessage(t: TradeInfo): string {
  const out = [
    "Olá! Tenho interesse em realizar uma permuta.",
    "",
    `Nome: ${t.name}`,
    `Produto que desejo oferecer: ${t.product}`,
    `Marca e modelo: ${t.brandModel}`,
    `Estado de conservação: ${CONDITION_LABEL[t.condition] ?? t.condition}`,
  ];
  if (t.desiredProduct) out.push(`Tenho interesse em: ${t.desiredProduct}`);
  if (t.description) out.push(`Descrição: ${t.description}`);
  if (t.photoUrls?.length) {
    out.push("", "Fotos:");
    t.photoUrls.forEach((u) => out.push(u));
  } else {
    out.push("", "Posso enviar as fotos do produto por aqui.");
  }
  out.push("", "Aguardo a avaliação da proposta. Obrigado!");
  return out.join("\n");
}

/**
 * Monta o link do WhatsApp da loja. Com número configurado, a mensagem vai
 * preenchida. Sem número, usa o link curto da loja (que não aceita texto);
 * nesse caso `prefilled` = false e a interface copia a mensagem.
 */
export function whatsappUrl(
  settings: { whatsapp_number?: string | null; whatsapp_link?: string | null },
  text: string,
): { url: string; prefilled: boolean } | null {
  const number = whatsappNumber(settings.whatsapp_number);
  if (number) return { url: `https://wa.me/${number}?text=${encodeURIComponent(text)}`, prefilled: true };
  if (settings.whatsapp_link) return { url: settings.whatsapp_link, prefilled: false };
  return null;
}
