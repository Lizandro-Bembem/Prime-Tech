"use server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSession } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { SUPABASE_URL } from "@/lib/env";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { fieldErrors, tradeSchema } from "@/lib/validation";
import { buildTradeMessage, whatsappUrl } from "@/lib/whatsapp";
import type { ActionResult } from "@/lib/types";

export async function submitTradeAction(input: unknown): Promise<ActionResult<{ url: string; prefilled: boolean; text: string }>> {
  const parsed = tradeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Verifique os campos destacados", fields: fieldErrors(parsed.error) };
  const d = parsed.data;

  if (!rateLimit(`trade:${await clientIp()}`, 8, 60 * 60_000)) {
    return { ok: false, error: "Muitas propostas enviadas. Tente novamente mais tarde." };
  }

  const { user } = await getSession();
  // Só aceita fotos enviadas pelo próprio usuário para o bucket de permutas
  const prefix = user ? `${SUPABASE_URL}/storage/v1/object/public/trade-photos/${user.id}/` : null;
  const photos = prefix ? d.photoUrls.filter((u) => u.startsWith(prefix)) : [];

  const { error } = await createAdminClient().from("trade_requests").insert({
    user_id: user?.id ?? null,
    name: d.name,
    phone: d.phone,
    product: d.product,
    brand_model: d.brandModel,
    condition: d.condition,
    description: d.description || null,
    desired_product: d.desiredProduct || null,
    photo_urls: photos,
  });
  if (error) {
    console.error("[trade]", error.message);
    return { ok: false, error: "Não foi possível registrar a proposta. Tente novamente." };
  }

  const settings = await getSettings();
  const text = buildTradeMessage({ ...d, photoUrls: photos });
  const link = whatsappUrl(settings, text);
  if (!link) return { ok: false, error: "O WhatsApp da loja ainda não foi configurado." };
  return { ok: true, data: { ...link, text } };
}
