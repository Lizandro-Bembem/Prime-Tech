import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { SignUpForm } from "@/components/auth/forms";
import { getSession } from "@/lib/auth";

export const metadata: Metadata = { title: "Criar conta", robots: { index: false } };

export default async function SignUpPage() {
  const { profile } = await getSession();
  if (profile) redirect("/conta");
  return (
    <AuthShell title="Criar conta" subtitle="Salve seu carrinho e receba promoções exclusivas">
      <SignUpForm />
    </AuthShell>
  );
}
