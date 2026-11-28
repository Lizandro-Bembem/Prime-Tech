"use server";
import { revalidatePath, revalidateTag } from "next/cache";
import { assertAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { audit, errorMessage } from "@/lib/audit";
import { fieldErrors, settingsSchema } from "@/lib/validation";
import type { ActionResult } from "@/lib/types";

export async function saveSettingsAction(_: ActionResult | null, formData: FormData): Promise<ActionResult> {
  try {
    const { user } = await assertAdmin();
    const parsed = settingsSchema.safeParse(Object.fromEntries(formData));
    if (!parsed.success) return { ok: false, error: "Verifique os campos", fields: fieldErrors(parsed.error) };
    const d = parsed.data;
    const supabase = await createClient();
    const row = {
      store_name: d.storeName,
      tagline: d.tagline || null,
      whatsapp_number: d.whatsappNumber,
      whatsapp_link: d.whatsappLink,
      instagram_handle: d.instagramHandle,
      address: d.address || null,
      address_reference: d.addressReference || null,
      city: d.city || null,
      opening_hours: d.openingHours || null,
      contact_email: d.contactEmail,
      about: d.about || null,
      logo_url: d.logoUrl,
      updated_by: user.id,
    };
    const { error } = await supabase.from("store_settings").update(row).eq("id", 1);
    if (error) throw error;
    await audit(user.id, "settings.update", null, { whatsapp_number: row.whatsapp_number });
    revalidateTag("settings");
    revalidatePath("/", "layout");
    return { ok: true, message: "Configurações salvas" };
  } catch (e) {
    return { ok: false, error: errorMessage(e, "Não foi possível salvar as configurações") };
  }
}

export async function updateTradeStatusAction(id: string, status: "new" | "contacted" | "closed"): Promise<ActionResult> {
  try {
    const { user } = await assertAdmin();
    if (!["new", "contacted", "closed"].includes(status)) return { ok: false, error: "Status inválido" };
    const supabase = await createClient();
    const { error } = await supabase.from("trade_requests").update({ status }).eq("id", id);
    if (error) throw error;
    await audit(user.id, "trade.status", id, { status });
    revalidatePath("/admin/permutas");
    return { ok: true, message: "Status atualizado" };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}

export async function deleteTradeAction(id: string): Promise<ActionResult> {
  try {
    const { user } = await assertAdmin();
    const supabase = await createClient();
    const { data: t } = await supabase.from("trade_requests").select("photo_urls").eq("id", id).maybeSingle();
    const paths = ((t?.photo_urls ?? []) as string[]).map((u) => u.split("/trade-photos/")[1]).filter(Boolean);
    if (paths.length) await supabase.storage.from("trade-photos").remove(paths);
    const { error } = await supabase.from("trade_requests").delete().eq("id", id);
    if (error) throw error;
    await audit(user.id, "trade.delete", id);
    revalidatePath("/admin/permutas");
    return { ok: true, message: "Proposta excluída" };
  } catch (e) {
    return { ok: false, error: errorMessage(e) };
  }
}
