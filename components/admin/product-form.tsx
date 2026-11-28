"use client";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/toast";
import { saveProductAction } from "@/app/actions/products";
import { getBrowserClient } from "@/lib/supabase/client";
import { compressImage, randomName } from "@/lib/image-client";
import { STOCK_LABEL, slugify } from "@/lib/format";
import type { Category, Product, Spec } from "@/lib/types";

/** "1.299,90" | "1299.90" | "R$ 59,9" → "1299.90" (string vazia se vazio) */
function parseMoney(v: FormDataEntryValue | null): string {
  let s = String(v ?? "").replace(/[^\d,.-]/g, "").trim();
  if (!s) return "";
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  return s;
}

interface Img {
  url: string;
  path: string | null;
  alt?: string;
}

export function ProductForm({ product, categories }: { product?: Product | null; categories: Category[] }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [images, setImages] = useState<Img[]>(product?.images?.map((i) => ({ url: i.url, path: i.storage_path, alt: i.alt ?? "" })) ?? []);
  const [specs, setSpecs] = useState<Spec[]>(product?.specs ?? []);
  const [uploading, setUploading] = useState(0);
  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!product);
  const fileRef = useRef<HTMLInputElement>(null);

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    const supabase = getBrowserClient();
    if (!supabase) return;
    const list = Array.from(files).slice(0, 10 - images.length);
    setUploading(list.length);
    for (const file of list) {
      try {
        const blob = await compressImage(file, 1600, 0.86);
        const path = `produtos/${new Date().getFullYear()}/${randomName()}`;
        const { error } = await supabase.storage.from("product-images").upload(path, blob, { contentType: "image/webp", cacheControl: "31536000" });
        if (error) throw error;
        const { data } = supabase.storage.from("product-images").getPublicUrl(path);
        setImages((cur) => [...cur, { url: data.publicUrl, path, alt: "" }]);
      } catch (e) {
        console.error(e);
        toast(`Falha ao enviar ${file.name}`, "error");
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  const move = (i: number, d: number) =>
    setImages((cur) => {
      const next = [...cur];
      const j = i + d;
      if (j < 0 || j >= next.length) return cur;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      name,
      slug,
      categoryId: fd.get("categoryId"),
      brand: fd.get("brand"),
      model: fd.get("model"),
      price: parseMoney(fd.get("price")),
      compareAtPrice: parseMoney(fd.get("compareAtPrice")),
      description: fd.get("description"),
      additionalInfo: fd.get("additionalInfo"),
      stockStatus: fd.get("stockStatus"),
      featured: fd.get("featured") === "on",
      active: fd.get("active") === "on",
      specs: specs.filter((s) => s.label.trim() && s.value.trim()),
      images: images.map((i) => ({ url: i.url, path: i.path, alt: i.alt || undefined })),
    };
    start(async () => {
      const r = await saveProductAction(product?.id ?? null, payload);
      if (!r.ok) {
        setErrors(r.fields ?? {});
        toast(r.error, "error");
        return;
      }
      setErrors({});
      toast(r.message ?? "Salvo");
      router.push("/admin/produtos");
      router.refresh();
    });
  };

  const err = (k: string) => errors[k] && <p className="field-error">{errors[k]}</p>;

  return (
    <form onSubmit={onSubmit} className="has-action-bar grid grid-cols-[minmax(0,1fr)] gap-5 md:gap-6 xl:grid-cols-[minmax(0,1fr)_340px]" noValidate>
      <div className="space-y-6">
        <section className="card space-y-4 p-5 md:p-6">
          <h2 className="font-bold">Informações do produto</h2>
          <div className="field">
            <label className="label" htmlFor="name">Nome do produto *</label>
            <input
              id="name"
              className="input"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (!slugTouched) setSlug(slugify(e.target.value));
              }}
              required
              maxLength={120}
              aria-invalid={!!errors.name}
            />
            {err("name")}
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="field">
              <label className="label" htmlFor="categoryId">Categoria *</label>
              <select id="categoryId" name="categoryId" className="input" defaultValue={product?.category_id ?? ""} required aria-invalid={!!errors.categoryId}>
                <option value="" disabled>
                  Selecione
                </option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {err("categoryId")}
            </div>
            <div className="field">
              <label className="label" htmlFor="brand">Marca</label>
              <input id="brand" name="brand" className="input" defaultValue={product?.brand ?? ""} maxLength={60} />
            </div>
            <div className="field">
              <label className="label" htmlFor="model">Modelo</label>
              <input id="model" name="model" className="input" defaultValue={product?.model ?? ""} maxLength={80} />
            </div>
          </div>
          <div className="field">
            <label className="label" htmlFor="description">Descrição</label>
            <textarea id="description" name="description" className="input min-h-[140px]" defaultValue={product?.description ?? ""} maxLength={5000} />
          </div>
          <div className="field">
            <label className="label" htmlFor="additionalInfo">Informações adicionais</label>
            <textarea id="additionalInfo" name="additionalInfo" className="input" defaultValue={product?.additional_info ?? ""} maxLength={3000} placeholder="Garantia, itens inclusos, observações…" />
          </div>
        </section>

        <section className="card space-y-4 p-5 md:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">Imagens</h2>
            <span className="text-xs text-subtle">{images.length}/10 · a primeira é a capa</span>
          </div>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
            {images.map((img, i) => (
              <div key={img.url} className="group relative aspect-square overflow-hidden rounded-xl bg-ink-800 ring-1 ring-white/10">
                <Image src={img.url} alt="" fill sizes="160px" className="object-contain p-1.5" />
                {i === 0 && <span className="badge badge-gold absolute left-1.5 top-1.5">Capa</span>}
                <div className="absolute inset-x-1 bottom-1 flex justify-between gap-1">
                  <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="grid h-7 w-7 place-items-center rounded-full bg-black/70 disabled:opacity-30" aria-label="Mover para a esquerda">
                    <Icon name="chevron-left" size={14} />
                  </button>
                  <button type="button" onClick={() => setImages((c) => c.filter((_, j) => j !== i))} className="grid h-7 w-7 place-items-center rounded-full bg-black/70 text-brand-300" aria-label="Remover imagem">
                    <Icon name="trash" size={14} />
                  </button>
                  <button type="button" onClick={() => move(i, 1)} disabled={i === images.length - 1} className="grid h-7 w-7 place-items-center rounded-full bg-black/70 disabled:opacity-30" aria-label="Mover para a direita">
                    <Icon name="chevron-right" size={14} />
                  </button>
                </div>
              </div>
            ))}
            {Array.from({ length: uploading }).map((_, i) => (
              <div key={`up-${i}`} className="skeleton aspect-square rounded-xl" />
            ))}
            {images.length + uploading < 10 && (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="grid aspect-square place-items-center rounded-xl border-2 border-dashed border-white/15 text-muted transition hover:border-brand-500 hover:text-white"
              >
                <span className="flex flex-col items-center gap-1 text-xs">
                  <Icon name="upload" size={24} /> Adicionar
                </span>
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
          <p className="hint">As fotos são otimizadas automaticamente (WebP, até 1600 px).</p>
        </section>

        <section className="card space-y-3 p-5 md:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">Especificações</h2>
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setSpecs((s) => [...s, { label: "", value: "" }])} disabled={specs.length >= 30}>
              <Icon name="plus" size={16} /> Adicionar
            </button>
          </div>
          {specs.length === 0 && <p className="text-sm text-subtle">Ex.: Armazenamento → 256 GB · Bateria → 5000 mAh · Cor → Preto</p>}
          {specs.map((s, i) => (
            <div key={i} className="flex gap-2">
              <input className="input !w-2/5" placeholder="Característica" value={s.label} maxLength={40} onChange={(e) => setSpecs((c) => c.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} aria-label="Característica" />
              <input className="input flex-1" placeholder="Valor" value={s.value} maxLength={160} onChange={(e) => setSpecs((c) => c.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} aria-label="Valor" />
              <button type="button" className="btn btn-icon text-subtle hover:text-brand-400" onClick={() => setSpecs((c) => c.filter((_, j) => j !== i))} aria-label="Remover">
                <Icon name="x" size={18} />
              </button>
            </div>
          ))}
        </section>
      </div>

      <aside className="space-y-6 xl:sticky xl:top-24 xl:h-fit">
        <section className="card space-y-4 p-5">
          <h2 className="font-bold">Preço e disponibilidade</h2>
          <div className="field">
            <label className="label" htmlFor="price">Preço (R$) *</label>
            <input id="price" name="price" className="input" inputMode="decimal" defaultValue={product ? product.price.toFixed(2).replace(".", ",") : ""} placeholder="0,00" required aria-invalid={!!errors.price} />
            {err("price")}
          </div>
          <div className="field">
            <label className="label" htmlFor="compareAtPrice">Preço “de” (opcional)</label>
            <input id="compareAtPrice" name="compareAtPrice" className="input" inputMode="decimal" defaultValue={product?.compare_at_price ? product.compare_at_price.toFixed(2).replace(".", ",") : ""} placeholder="Mostra desconto" aria-invalid={!!errors.compareAtPrice} />
            {err("compareAtPrice")}
          </div>
          <div className="field">
            <label className="label" htmlFor="stockStatus">Disponibilidade</label>
            <select id="stockStatus" name="stockStatus" className="input" defaultValue={product?.stock_status ?? "in_stock"}>
              {Object.entries(STOCK_LABEL).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-white/[0.03] p-3">
            <span className="text-sm font-semibold">
              Destacar na página inicial
              <span className="block text-xs font-normal text-subtle">Aparece em “Destaques”</span>
            </span>
            <input type="checkbox" name="featured" defaultChecked={product?.featured ?? false} className="h-5 w-5 accent-[var(--color-gold-500)]" />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl bg-white/[0.03] p-3">
            <span className="text-sm font-semibold">
              Visível no catálogo
              <span className="block text-xs font-normal text-subtle">Desmarque para ocultar sem excluir</span>
            </span>
            <input type="checkbox" name="active" defaultChecked={product?.active ?? true} className="h-5 w-5 accent-[var(--color-brand-500)]" />
          </label>
        </section>
        <section className="card space-y-3 p-5">
          <div className="field">
            <label className="label" htmlFor="slug">Endereço da página</label>
            <div className="flex items-center rounded-[0.85rem] border border-ink-700 bg-ink-900 pl-3 text-sm text-subtle">
              /produto/
              <input
                id="slug"
                className="min-h-[46px] flex-1 bg-transparent pr-3 text-fg outline-none"
                value={slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlug(slugify(e.target.value));
                }}
              />
            </div>
          </div>
          <div className="mobile-action-bar">
            <button className="btn btn-primary w-full" disabled={pending || uploading > 0}>
              {pending ? "Salvando…" : uploading > 0 ? "Enviando fotos…" : product ? "Salvar alterações" : "Cadastrar produto"}
            </button>
          </div>
        </section>
      </aside>
    </form>
  );
}
