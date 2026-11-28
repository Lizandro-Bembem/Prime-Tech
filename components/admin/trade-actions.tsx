"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/toast";
import { deleteTradeAction, updateTradeStatusAction } from "@/app/actions/settings";
import { whatsappNumber } from "@/lib/format";

export function TradeActions({ id, status, phone }: { id: string; status: string; phone: string | null }) {
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const wa = whatsappNumber(phone);
  return (
    <div className="flex flex-wrap items-center gap-2" aria-busy={pending}>
      <select
        className="input !min-h-9 !w-auto !rounded-lg !py-1 !text-sm"
        value={status}
        disabled={pending}
        aria-label="Status"
        onChange={(e) =>
          start(async () => {
            const r = await updateTradeStatusAction(id, e.target.value as "new" | "contacted" | "closed");
            if (!r.ok) toast(r.error, "error");
            router.refresh();
          })
        }
      >
        <option value="new">Nova</option>
        <option value="contacted">Em contato</option>
        <option value="closed">Finalizada</option>
      </select>
      {wa && (
        <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="btn btn-sm bg-[#25d366]/15 text-[#25d366]">
          <Icon name="whatsapp" size={16} /> Responder
        </a>
      )}
      <button
        className="btn btn-icon !h-9 !min-h-9 !w-9 text-subtle hover:text-brand-400"
        aria-label="Excluir proposta"
        disabled={pending}
        onClick={() =>
          confirm("Excluir esta proposta e as fotos?") &&
          start(async () => {
            const r = await deleteTradeAction(id);
            toast(r.ok ? r.message ?? "Excluída" : r.error, r.ok ? "success" : "error");
            router.refresh();
          })
        }
      >
        <Icon name="trash" size={16} />
      </button>
    </div>
  );
}
