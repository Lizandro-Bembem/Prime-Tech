"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/toast";
import { deleteCategoryAction, saveCategoryAction } from "@/app/actions/products";
import type { Category } from "@/lib/types";

const ICONS = ["phone", "headphones", "speaker", "charger", "watch", "case", "box", "cable", "gamepad", "tablet"];

function CategoryEditor({ category, onDone }: { category?: Category; onDone: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [icon, setIcon] = useState(category?.icon ?? "box");
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        start(async () => {
          const r = await saveCategoryAction(category?.id ?? null, {
            name: fd.get("name"),
            slug: fd.get("slug"),
            description: fd.get("description"),
            icon,
            sortOrder: fd.get("sortOrder"),
          });
          toast(r.ok ? r.message ?? "Salvo" : r.error, r.ok ? "success" : "error");
          if (r.ok) {
            onDone();
            router.refresh();
          }
        });
      }}
    >
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_100px]">
        <input name="name" className="input" placeholder="Nome" defaultValue={category?.name} required maxLength={60} aria-label="Nome" />
        <input name="slug" className="input" placeholder="endereço (automático)" defaultValue={category?.slug} aria-label="Endereço" />
        <input name="sortOrder" className="input" type="number" min={0} max={999} defaultValue={category?.sort_order ?? 0} aria-label="Ordem" />
      </div>
      <input name="description" className="input" placeholder="Descrição curta" defaultValue={category?.description ?? ""} maxLength={200} aria-label="Descrição" />
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Ícone">
        {ICONS.map((i) => (
          <button key={i} type="button" role="radio" aria-checked={icon === i} onClick={() => setIcon(i)} className={`grid h-11 w-11 place-items-center rounded-xl border ${icon === i ? "border-brand-500 bg-brand-500/20 text-white" : "border-white/10 text-muted"}`} aria-label={i}>
            <Icon name={i} size={20} />
          </button>
        ))}
      </div>
      <div className="flex gap-2">
        <button className="btn btn-primary btn-sm" disabled={pending}>
          {pending ? "Salvando…" : "Salvar"}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onDone}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

export function CategoryManager({ categories, counts }: { categories: Category[]; counts: Record<string, number> }) {
  const toast = useToast();
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="space-y-3">
      {editing === "new" ? (
        <div className="card p-5">
          <CategoryEditor onDone={() => setEditing(null)} />
        </div>
      ) : (
        <button className="btn btn-primary" onClick={() => setEditing("new")}>
          <Icon name="plus" size={18} /> Nova categoria
        </button>
      )}
      <ul className="space-y-2">
        {categories.map((c) => (
          <li key={c.id} className="card p-4">
            {editing === c.id ? (
              <CategoryEditor category={c} onDone={() => setEditing(null)} />
            ) : (
              <div className="flex items-center gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-500/15 text-brand-300">
                  <Icon name={c.icon} size={20} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{c.name}</p>
                  <p className="truncate text-xs text-subtle">
                    /{c.slug} · {counts[c.id] ?? 0} produto(s) · ordem {c.sort_order}
                  </p>
                </div>
                <button className="btn btn-icon text-muted hover:text-white" onClick={() => setEditing(c.id)} aria-label={`Editar ${c.name}`}>
                  <Icon name="edit" size={18} />
                </button>
                <button
                  className="btn btn-icon text-subtle hover:text-brand-400"
                  disabled={pending}
                  aria-label={`Excluir ${c.name}`}
                  onClick={() =>
                    confirm(`Excluir a categoria "${c.name}"?`) &&
                    start(async () => {
                      const r = await deleteCategoryAction(c.id);
                      toast(r.ok ? r.message ?? "Excluída" : r.error, r.ok ? "success" : "error");
                      router.refresh();
                    })
                  }
                >
                  <Icon name="trash" size={18} />
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
