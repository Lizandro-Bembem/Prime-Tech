import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignInForm } from "@/components/auth/forms";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Entrar", robots: { index: false } };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ next?: string; erro?: string }> }) {
  const sp = await searchParams;
  const { profile } = await getSession();
  if (profile) redirect(profile.role === "admin" ? "/admin" : "/conta");
  const notice = sp.erro === "link-invalido" ? "O link é inválido ou expirou. Solicite um novo." : undefined;
  return (
    <AuthShell title="Entrar" subtitle="Acesse sua conta de cliente ou o painel administrativo">
      <SignInForm next={sp.next} notice={notice} />
    </AuthShell>
  );
}
