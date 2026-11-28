"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/toast";
import { deleteProductAction, quickUpdateProductAction } from "@/app/actions/products";
import { STOCK_LABEL } from "@/lib/format";

export function ProductRowActions({ id, name, featured, active, stock }: { id: string; name: string; featured: boolean; active: boolean; stock: string }) {
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>) =>
    start(async () => {
      const r = await fn();
      if (!r.ok) toast(r.error ?? "Erro", "error");
      router.refresh();
    });

  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-busy={pending}>
      <select
        aria-label="Disponibilidade"
        className="input !min-h-9 !w-auto !rounded-lg !py-1 !pl-2 !text-xs"
        value={stock}
        onChange={(e) => run(() => quickUpdateProductAction(id, { stock_status: e.target.value }))}
        disabled={pending}
      >
        {Object.entries(STOCK_LABEL).map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
      <button
        className={`btn btn-icon !h-9 !min-h-9 !w-9 ${featured ? "text-gold-400" : "text-subtle"}`}
        title={featured ? "Remover dos destaques" : "Destacar na página inicial"}
        aria-pressed={featured}
        onClick={() => run(() => quickUpdateProductAction(id, { featured: !featured }))}
        disabled={pending}
      >
        <Icon name="star" size={18} fill={featured ? "currentColor" : "none"} />
      </button>
      <button
        className={`btn btn-icon !h-9 !min-h-9 !w-9 ${active ? "text-emerald-400" : "text-subtle"}`}
        title={active ? "Ocultar do catálogo" : "Mostrar no catálogo"}
        aria-pressed={active}
        onClick={() => run(() => quickUpdateProductAction(id, { active: !active }))}
        disabled={pending}
      >
        <Icon name={active ? "eye" : "eye-off"} size={18} />
      </button>
      <Link href={`/admin/produtos/${id}`} className="btn btn-icon !h-9 !min-h-9 !w-9 text-muted hover:text-white" title="Editar">
        <Icon name="edit" size={18} />
      </Link>
      <button
        className="btn btn-icon !h-9 !min-h-9 !w-9 text-subtle hover:text-brand-400"
        title="Excluir"
        onClick={() => confirm(`Excluir "${name}"? Esta ação não pode ser desfeita.`) && run(() => deleteProductAction(id))}
        disabled={pending}
      >
        <Icon name="trash" size={18} />
      </button>
    </div>
  );
}
