import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetForm } from "@/components/auth/forms";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Nova senha", robots: { index: false } };

export default async function ResetPage() {
  const { user } = await getSession();
  return (
    <AuthShell title="Nova senha" subtitle="Escolha uma senha forte que você não usa em outros sites">
      {user ? (
        <ResetForm />
      ) : (
        <div className="space-y-4 text-center text-sm text-muted">
          <p>O link de redefinição é inválido ou expirou.</p>
          <Link href="/recuperar-senha" className="btn btn-primary w-full">
            Solicitar novo link
          </Link>
        </div>
      )}
    </AuthShell>
  );
}
