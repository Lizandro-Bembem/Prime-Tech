import { notFound } from "next/navigation";
import { AdminHeader } from "@/components/admin/ui";
import { NotificationForm } from "@/components/admin/notification-form";
import { createClient } from "@/lib/supabase/server";
import type { NotificationRow, ScheduleRow } from "@/lib/types";

export const metadata = { title: "Editar notificação" };

export default async function EditNotificationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [{ data: n }, { data: s }] = await Promise.all([
    supabase.from("notifications").select("*").eq("id", id).maybeSingle(),
    supabase.from("notification_schedules").select("*").eq("notification_id", id).maybeSingle(),
  ]);
  if (!n) notFound();
  return (
    <>
      <AdminHeader title="Editar notificação" subtitle="Ao salvar, o próximo envio é recalculado." back="/admin/notificacoes" />
      <NotificationForm notification={n as NotificationRow} schedule={s as ScheduleRow | null} />
    </>
  );
}
