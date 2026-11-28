"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Icon } from "@/components/icons";
import { useToast } from "@/components/toast";
import { deleteDispatchAction, deleteNotificationAction, sendNowAction, setNotificationStatusAction } from "@/app/actions/notifications";

export function NotificationActions({ id, status }: { id: string; status: string }) {
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>) =>
    start(async () => {
      const r = await fn();
      toast(r.ok ? r.message ?? "Feito" : r.error ?? "Erro", r.ok ? "success" : "error");
      router.refresh();
    });
  const btn = "btn btn-sm btn-ghost";
  return (
    <div className="flex flex-wrap gap-1.5" aria-busy={pending}>
      {(status === "scheduled" || status === "paused") && (
        <Link href={`/admin/notificacoes/${id}`} className={btn}>
          <Icon name="edit" size={16} /> Editar
        </Link>
      )}
      {status === "scheduled" && (
        <button className={btn} disabled={pending} onClick={() => run(() => setNotificationStatusAction(id, "pause"))}>
          <Icon name="pause" size={16} /> Pausar
        </button>
      )}
      {status === "paused" && (
        <button className={btn} disabled={pending} onClick={() => run(() => setNotificationStatusAction(id, "resume"))}>
          <Icon name="play" size={16} /> Retomar
        </button>
      )}
      {(status === "scheduled" || status === "paused") && (
        <button className={btn} disabled={pending} onClick={() => confirm("Cancelar os próximos envios desta notificação?") && run(() => setNotificationStatusAction(id, "cancel"))}>
          <Icon name="x" size={16} /> Cancelar
        </button>
      )}
      <button className={btn} disabled={pending} onClick={() => confirm("Enviar esta notificação agora para todos os inscritos?") && run(() => sendNowAction(id))}>
        <Icon name="send" size={16} /> Enviar agora
      </button>
      <button className="btn btn-sm btn-danger" disabled={pending} onClick={() => confirm("Excluir esta notificação? O histórico de envios é mantido.") && run(() => deleteNotificationAction(id))}>
        <Icon name="trash" size={16} />
      </button>
    </div>
  );
}

export function DispatchDelete({ id }: { id: string }) {
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      className="btn btn-icon !h-9 !min-h-9 !w-9 text-subtle hover:text-brand-400"
      disabled={pending}
      aria-label="Remover do histórico"
      onClick={() =>
        confirm("Remover este envio do histórico? Ele deixará de aparecer para os clientes.") &&
        start(async () => {
          const r = await deleteDispatchAction(id);
          toast(r.ok ? r.message ?? "Removido" : r.error, r.ok ? "success" : "error");
          router.refresh();
        })
      }
    >
      <Icon name="trash" size={16} />
    </button>
  );
}
