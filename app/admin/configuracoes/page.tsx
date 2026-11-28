import { AdminHeader } from "@/components/admin/ui";
import { SettingsForm } from "@/components/admin/settings-form";
import { getSettings } from "@/lib/data";

export const metadata = { title: "Configurações" };

export default async function SettingsPage() {
  const settings = await getSettings();
  return (
    <>
      <AdminHeader title="Configurações" subtitle="Dados da loja exibidos no site e usados nos pedidos pelo WhatsApp." />
      <SettingsForm settings={settings} />
    </>
  );
}
