import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotForm } from "@/components/auth/forms";

export const metadata: Metadata = { title: "Recuperar senha", robots: { index: false } };

export default function ForgotPage() {
  return (
    <AuthShell title="Recuperar senha" subtitle="Enviaremos um link seguro para você criar uma nova senha">
      <ForgotForm />
    </AuthShell>
  );
}
