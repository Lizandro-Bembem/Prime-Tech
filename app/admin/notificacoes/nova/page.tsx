import { AdminHeader } from "@/components/admin/ui";
import { NotificationForm } from "@/components/admin/notification-form";

export const metadata = { title: "Nova notificação" };

export default function NewNotificationPage() {
  return (
    <>
      <AdminHeader title="Adicionar notificação" subtitle="Crie o aviso e programe quando ele será enviado." back="/admin/notificacoes" />
      <NotificationForm />
    </>
  );
}
