"use client";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { Icon } from "./icons";
import { useToast } from "./toast";
import { submitTradeAction } from "@/app/actions/trade";
import { getBrowserClient } from "@/lib/supabase/client";
import { compressImage, randomName } from "@/lib/image-client";
import { CONDITION_LABEL } from "@/lib/whatsapp";

export function TradeForm({ userId, defaultName, defaultPhone }: { userId: string | null; defaultName: string; defaultPhone: string }) {
  const toast = useToast();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<{ url: string; path: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [done, setDone] = useState<{ url: string; prefilled: boolean } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const onFiles = async (files: FileList | null) => {
    if (!files || !userId) return;
    const supabase = getBrowserClient();
    if (!supabase) return;
    setUploading(true);
    try {
      for (const file of Array.from(files).slice(0, 5 - photos.length)) {
        if (file.size > 15 * 1024 * 1024) {
          toast(`${file.name} é muito grande (máx. 15 MB)`, "error");
          continue;
        }
        const blob = await compressImage(file, 1400, 0.82);
        const path = `${userId}/${randomName()}`;
        const { error } = await supabase.storage.from("trade-photos").upload(path, blob, { contentType: "image/webp", upsert: false });
        if (error) throw error;
        const { data } = supabase.storage.from("trade-photos").getPublicUrl(path);
        setPhotos((p) => [...p, { url: data.publicUrl, path }]);
      }
    } catch {
      toast("Não foi possível enviar a foto.", "error");
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const removePhoto = async (path: string) => {
    setPhotos((p) => p.filter((x) => x.path !== path));
    await getBrowserClient()?.storage.from("trade-photos").remove([path]);
  };

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      name: fd.get("name"),
      phone: fd.get("phone"),
      product: fd.get("product"),
      brandModel: fd.get("brandModel"),
      condition: fd.get("condition"),
      description: fd.get("description"),
      desiredProduct: fd.get("desiredProduct"),
      photoUrls: photos.map((p) => p.url),
    };
    // abre a janela já no clique (evita bloqueio de pop-up no celular)
    const win = window.open("about:blank", "_blank");
    start(async () => {
      const res = await submitTradeAction(payload);
      if (!res.ok) {
        win?.close();
        setErrors(res.fields ?? {});
        toast(res.error, "error");
        return;
      }
      setErrors({});
      const link = res.data!;
      if (!link.prefilled) {
        await navigator.clipboard?.writeText(link.text).catch(() => {});
        toast("Mensagem copiada! Cole na conversa do WhatsApp.", "info");
      }
      if (win) win.location.href = link.url;
      else window.location.href = link.url;
      setDone(link);
    });
  };

  if (done) {
    return (
      <div className="card p-8 text-center">
        <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-emerald-500/15 text-emerald-400">
          <Icon name="check" size={32} />
        </span>
        <h2 className="mt-4 text-2xl font-bold">Proposta registrada!</h2>
        <p className="mt-2 text-muted">Abrimos o WhatsApp da loja com os dados da sua permuta. É só enviar a mensagem.</p>
        <a href={done.url} target="_blank" rel="noopener noreferrer" className="btn btn-whatsapp mt-6">
          <Icon name="whatsapp" size={20} /> Abrir WhatsApp novamente
        </a>
      </div>
    );
  }

  const err = (k: string) => errors[k] && <p className="field-error">{errors[k]}</p>;

  return (
    <form onSubmit={onSubmit} className="card space-y-4 p-5 md:p-7" noValidate>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="field">
          <label className="label" htmlFor="name">Seu nome *</label>
          <input id="name" name="name" className="input" defaultValue={defaultName} required maxLength={120} autoComplete="name" aria-invalid={!!errors.name} />
          {err("name")}
        </div>
        <div className="field">
          <label className="label" htmlFor="phone">Telefone / WhatsApp</label>
          <input id="phone" name="phone" className="input" defaultValue={defaultPhone} inputMode="tel" autoComplete="tel" placeholder="(71) 9 0000-0000" aria-invalid={!!errors.phone} />
          {err("phone")}
        </div>
        <div className="field">
          <label className="label" htmlFor="product">Produto que deseja oferecer *</label>
          <input id="product" name="product" className="input" placeholder="Ex.: celular, smartwatch, caixa de som" required maxLength={120} aria-invalid={!!errors.product} />
          {err("product")}
        </div>
        <div className="field">
          <label className="label" htmlFor="brandModel">Marca e modelo *</label>
          <input id="brandModel" name="brandModel" className="input" placeholder="Ex.: Xiaomi Redmi Note 13, 256 GB" required maxLength={120} aria-invalid={!!errors.brandModel} />
          {err("brandModel")}
        </div>
        <div className="field">
          <label className="label" htmlFor="condition">Estado de conservação *</label>
          <select id="condition" name="condition" className="input" required defaultValue="" aria-invalid={!!errors.condition}>
            <option value="" disabled>
              Selecione
            </option>
            {Object.entries(CONDITION_LABEL).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          {err("condition")}
        </div>
        <div className="field">
          <label className="label" htmlFor="desiredProduct">Produto de interesse na loja</label>
          <input id="desiredProduct" name="desiredProduct" className="input" placeholder="Opcional" maxLength={160} />
        </div>
      </div>
      <div className="field">
        <label className="label" htmlFor="description">Descrição</label>
        <textarea id="description" name="description" className="input" maxLength={2000} placeholder="Tempo de uso, acessórios inclusos, bateria, detalhes ou defeitos…" />
      </div>

      <div className="field">
        <span className="label">Fotos do produto</span>
        {userId ? (
          <>
            <div className="flex flex-wrap gap-2">
              {photos.map((p) => (
                <div key={p.path} className="relative h-24 w-24 overflow-hidden rounded-xl bg-ink-800">
                  <Image src={p.url} alt="Foto enviada" fill sizes="96px" className="object-cover" />
                  <button type="button" onClick={() => removePhoto(p.path)} className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/70" aria-label="Remover foto">
                    <Icon name="x" size={14} />
                  </button>
                </div>
              ))}
              {photos.length < 5 && (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="grid h-24 w-24 place-items-center rounded-xl border-2 border-dashed border-white/15 text-muted hover:border-brand-500 hover:text-white"
                >
                  {uploading ? <span className="text-xs">Enviando…</span> : <Icon name="image" size={26} />}
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => onFiles(e.target.files)} />
            <p className="hint">Até 5 fotos. Elas vão como link na mensagem para a loja avaliar.</p>
          </>
        ) : (
          <p className="hint">
            <Link href="/entrar?next=/permutas" className="font-semibold text-gold-400">
              Entre na sua conta
            </Link>{" "}
            para anexar fotos aqui — ou envie as fotos direto na conversa do WhatsApp.
          </p>
        )}
      </div>

      <button className="btn btn-whatsapp w-full md:w-auto" disabled={pending || uploading}>
        <Icon name="whatsapp" size={20} /> {pending ? "Enviando…" : "Enviar proposta pelo WhatsApp"}
      </button>
    </form>
  );
}
