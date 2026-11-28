import { describe, expect, it } from "vitest";
import { buildOrderMessage, buildTradeMessage, orderTotal, whatsappUrl } from "@/lib/whatsapp";
import { notificationSchema, productSchema, signUpSchema, tradeSchema } from "@/lib/validation";
import { formatBRL, formatPhone, slugify, whatsappNumber } from "@/lib/format";

describe("mensagem de pedido", () => {
  const lines = [
    { name: "Fone Bluetooth X", brand: "Marca", quantity: 2, unitPrice: 59.9, url: "https://loja/produto/fone-x" },
    { name: "Carregador 20W", quantity: 1, unitPrice: 49.5 },
  ];
  it("calcula total", () => expect(orderTotal(lines)).toBe(169.3));
  it("contém nome, produtos, quantidades, valores, link e total", () => {
    const msg = buildOrderMessage("Ana", lines);
    expect(msg).toContain("Olá! Gostaria de realizar um pedido.");
    expect(msg).toContain("Cliente: Ana");
    expect(msg).toContain("1) Produto: Fone Bluetooth X (Marca)");
    expect(msg).toContain("Quantidade: 2");
    expect(msg).toContain("Valor: R$ 59,90 (subtotal R$ 119,80)");
    expect(msg).toContain("Link: https://loja/produto/fone-x");
    expect(msg).toContain("Total: R$ 169,30");
    expect(msg.trim().endsWith("Gostaria de mais informações sobre a compra.")).toBe(true);
  });
});

describe("link do WhatsApp", () => {
  it("usa número com texto preenchido", () => {
    const r = whatsappUrl({ whatsapp_number: "71999990000" }, "Olá & tchau");
    expect(r).toEqual({ url: "https://wa.me/5571999990000?text=Ol%C3%A1%20%26%20tchau", prefilled: true });
  });
  it("sem número, cai no link curto sem texto", () => {
    const r = whatsappUrl({ whatsapp_number: null, whatsapp_link: "https://wa.me/message/ABC" }, "x");
    expect(r).toEqual({ url: "https://wa.me/message/ABC", prefilled: false });
  });
  it("sem nada configurado retorna null", () => expect(whatsappUrl({}, "x")).toBeNull());
});

describe("permuta", () => {
  it("mensagem com dados e fotos", () => {
    const msg = buildTradeMessage({
      name: "João", product: "iPhone", brandModel: "Apple iPhone 11", condition: "bom",
      photoUrls: ["https://x/1.webp"],
    });
    expect(msg).toContain("interesse em realizar uma permuta");
    expect(msg).toContain("Estado de conservação: Bom (leves marcas de uso)");
    expect(msg).toContain("https://x/1.webp");
  });
  it("valida estado de conservação", () => {
    expect(tradeSchema.safeParse({ name: "Jo", product: "Cel", brandModel: "X Y", condition: "otimo" }).success).toBe(false);
  });
});

describe("validação", () => {
  it("cadastro: normaliza username/telefone e exige senha forte", () => {
    const ok = signUpSchema.safeParse({
      username: "Ana.Silva", email: "ANA@Ex.com", phone: "(71) 98888-7777", password: "segura123", confirmPassword: "segura123",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.username).toBe("ana.silva");
      expect(ok.data.email).toBe("ana@ex.com");
      expect(ok.data.phone).toBe("71988887777");
    }
    expect(signUpSchema.safeParse({ username: "an", email: "x", phone: "1", password: "123", confirmPassword: "1" }).success).toBe(false);
    expect(
      signUpSchema.safeParse({ username: "ana", email: "a@b.co", phone: "71988887777", password: "segura123", confirmPassword: "outra123" }).success,
    ).toBe(false);
  });
  it("produto: gera slug e valida preço 'de'", () => {
    const base = { name: "Caixa de Som JBL Boombox 3", categoryId: "6f1c1e0a-2b1a-4c1e-9f1a-1a2b3c4d5e6f", price: "1999.9", stockStatus: "in_stock" };
    const r = productSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.slug).toBe("caixa-de-som-jbl-boombox-3");
    expect(productSchema.safeParse({ ...base, compareAtPrice: "100" }).success).toBe(false);
  });
  it("notificação: semanal exige dias; link precisa ser interno", () => {
    const base = { title: "Promo", body: "Teste", topic: "promocoes", startDate: "2026-11-28", sendTime: "12:00" };
    expect(notificationSchema.safeParse({ ...base, scheduleType: "weekly", weekdays: [] }).success).toBe(false);
    expect(notificationSchema.safeParse({ ...base, scheduleType: "weekly", weekdays: ["1", "5"] }).success).toBe(true);
    expect(notificationSchema.safeParse({ ...base, scheduleType: "once", linkUrl: "https://evil.com" }).success).toBe(false);
    expect(notificationSchema.safeParse({ ...base, scheduleType: "once", linkUrl: "//evil.com" }).success).toBe(false);
  });
});

describe("formatação", () => {
  it("moeda, telefone, slug", () => {
    expect(formatBRL(1234.5)).toBe("R$ 1.234,50");
    expect(formatPhone("71988887777")).toBe("(71) 98888-7777");
    expect(whatsappNumber("(71) 98888-7777")).toBe("5571988887777");
    expect(slugify("Fone de Ouvido Sem Fio — Ação!")).toBe("fone-de-ouvido-sem-fio-acao");
  });
});
