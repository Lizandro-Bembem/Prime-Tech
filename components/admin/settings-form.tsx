"use client";
import { useFormAction } from "@/lib/use-form-action";
/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import { Field, FormMessage } from "@/components/auth/fields";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/toast";
import { saveSettingsAction } from "@/app/actions/settings";
import { getBrowserClient } from "@/lib/supabase/client";
import { randomName } from "@/lib/image-client";
import { formatPhone } from "@/lib/format";
import type { ActionResult, StoreSettings } from "@/lib/types";

const fe = (s: ActionResult | null, k: string) => (s && !s.ok ? s.fields?.[k] : undefined);

export function SettingsForm({ settings }: { settings: StoreSettings }) {
  const toast = useToast();
  const [state, action, pending] = useFormAction(saveSettingsAction);
  const [logo, setLogo] = useState(settings.logo_url ?? "");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const uploadLogo = async (file?: File) => {
    if (!file) return;
    const supabase = getBrowserClient();
    if (!supabase) return;
    if (file.size > 2 * 1024 * 1024) return toast("Logo muito grande (máx. 2 MB)", "error");
    setUploading(true);
    const ext = file.type === "image/svg+xml" ? "svg" : file.type === "image/png" ? "png" : file.type === "image/jpeg" ? "jpg" : "webp";
    const path = `logo/${randomName(ext)}`;
    const { error } = await supabase.storage.from("branding").upload(path, file, { contentType: file.type });
    setUploading(false);
    if (error) return toast("Falha ao enviar a logo", "error");
    setLogo(supabase.storage.from("branding").getPublicUrl(path).data.publicUrl);
  };

  return (
    <form onSubmit={action} className="space-y-6">
      <FormMessage state={state} />
      <section className="card space-y-4 p-5 md:p-6">
        <h2 className="font-bold">WhatsApp (pedidos e permutas)</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Field
            label="Número do WhatsApp da loja"
            name="whatsappNumber"
            type="tel"
            inputMode="tel"
            defaultValue={settings.whatsapp_number ? formatPhone(settings.whatsapp_number) : ""}
            placeholder="(71) 9 0000-0000"
            hint="Com DDD. Usado para abrir a conversa com a mensagem do pedido já preenchida."
            error={fe(state, "whatsappNumber")}
          />
          <Field
            label="Link curto do WhatsApp (opcional)"
            name="whatsappLink"
            type="url"
            defaultValue={settings.whatsapp_link ?? ""}
            hint="Usado só se o número não estiver preenchido (não permite mensagem automática)."
            error={fe(state, "whatsappLink")}
          />
        </div>
      </section>

      <section className="card space-y-4 p-5 md:p-6">
        <h2 className="font-bold">Identidade da loja</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Nome da loja" name="storeName" defaultValue={settings.store_name} required error={fe(state, "storeName")} />
          <Field label="Slogan" name="tagline" defaultValue={settings.tagline ?? ""} />
          <Field label="Instagram (sem @)" name="instagramHandle" defaultValue={settings.instagram_handle ?? ""} />
          <Field label="E-mail de contato" name="contactEmail" type="email" defaultValue={settings.contact_email ?? ""} error={fe(state, "contactEmail")} />
        </div>
        <div className="field">
          <label className="label" htmlFor="about">Sobre a loja</label>
          <textarea id="about" name="about" className="input" defaultValue={settings.about ?? ""} maxLength={1000} />
        </div>
        <div className="field">
          <span className="label">Logo (opcional — substitui a logo padrão do site)</span>
          <input type="hidden" name="logoUrl" value={logo} />
          <div className="flex flex-wrap items-center gap-3">
            {logo && (
              <div className="flex h-16 items-center rounded-xl bg-ink-800 px-4">
                <img src={logo} alt="Logo" className="h-10 w-auto" />
              </div>
            )}
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => fileRef.current?.click()} disabled={uploading}>
              <Icon name="upload" size={16} /> {uploading ? "Enviando…" : logo ? "Trocar logo" : "Enviar logo"}
            </button>
            {logo && (
              <button type="button" className="btn btn-sm btn-danger" onClick={() => setLogo("")}>
                Usar logo padrão
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/png,image/webp,image/svg+xml,image/jpeg" className="hidden" onChange={(e) => uploadLogo(e.target.files?.[0])} />
        </div>
      </section>

      <section className="card space-y-4 p-5 md:p-6">
        <h2 className="font-bold">Endereço e atendimento</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Endereço" name="address" defaultValue={settings.address ?? ""} />
          <Field label="Cidade" name="city" defaultValue={settings.city ?? ""} />
          <Field label="Ponto de referência" name="addressReference" defaultValue={settings.address_reference ?? ""} />
          <Field label="Horário de funcionamento" name="openingHours" defaultValue={settings.opening_hours ?? ""} placeholder="Ex.: Seg. a sáb., 9h às 19h" />
        </div>
      </section>

      <button className="btn btn-primary" disabled={pending || uploading}>
        {pending ? "Salvando…" : "Salvar configurações"}
      </button>
    </form>
  );
}
