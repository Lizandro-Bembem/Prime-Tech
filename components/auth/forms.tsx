"use client";
import { useFormAction } from "@/lib/use-form-action";
import Link from "next/link";

import { Field, FormMessage, PasswordField } from "./fields";
import { forgotPasswordAction, resetPasswordAction, signInAction, signUpAction } from "@/app/actions/auth";
import type { ActionResult } from "@/lib/types";

const fe = (s: ActionResult | null, k: string) => (s && !s.ok ? s.fields?.[k] : undefined);

export function SignInForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, action, pending] = useFormAction(signInAction);
  return (
    <form onSubmit={action} className="space-y-4">
      {notice && !state && <FormMessage state={{ ok: false, error: notice }} />}
      <FormMessage state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <Field label="Usuário ou e-mail" name="identifier" autoComplete="username" required autoCapitalize="none" error={fe(state, "identifier")} />
      <PasswordField label="Senha" name="password" autoComplete="current-password" required error={fe(state, "password")} />
      <div className="text-right">
        <Link href="/recuperar-senha" className="text-sm font-semibold text-gold-400 hover:text-gold-300">
          Esqueci minha senha
        </Link>
      </div>
      <button className="btn btn-primary w-full" disabled={pending}>
        {pending ? "Entrando…" : "Entrar"}
      </button>
      <p className="text-center text-sm text-muted">
        Ainda não tem conta?{" "}
        <Link href={`/cadastro${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-white hover:text-gold-300">
          Cadastre-se
        </Link>
      </p>
    </form>
  );
}

export function SignUpForm() {
  const [state, action, pending] = useFormAction(signUpAction);
  if (state?.ok) {
    return (
      <div className="space-y-4 text-center">
        <FormMessage state={state} />
        <Link href="/entrar" className="btn btn-ghost w-full">
          Ir para o login
        </Link>
      </div>
    );
  }
  return (
    <form onSubmit={action} className="space-y-4">
      <FormMessage state={state} />
      <Field label="Nome completo (opcional)" name="fullName" autoComplete="name" maxLength={120} />
      <Field
        label="Nome de usuário"
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        required
        minLength={3}
        maxLength={30}
        pattern="[A-Za-z0-9_.]{3,30}"
        hint="Letras, números, ponto ou _ (3 a 30)"
        error={fe(state, "username")}
      />
      <Field label="E-mail" name="email" type="email" autoComplete="email" required error={fe(state, "email")} />
      <Field label="Telefone (WhatsApp)" name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="(71) 9 0000-0000" required error={fe(state, "phone")} />
      <PasswordField label="Senha" name="password" autoComplete="new-password" required minLength={8} hint="Mínimo de 8 caracteres, com letras e números" error={fe(state, "password")} />
      <PasswordField label="Confirmar senha" name="confirmPassword" autoComplete="new-password" required error={fe(state, "confirmPassword")} />
      <button className="btn btn-primary w-full" disabled={pending}>
        {pending ? "Criando conta…" : "Criar conta"}
      </button>
      <p className="text-center text-xs text-subtle">Seus dados são usados apenas para atendimento e pedidos na Prime Tech.</p>
      <p className="text-center text-sm text-muted">
        Já tem conta?{" "}
        <Link href="/entrar" className="font-semibold text-white hover:text-gold-300">
          Entrar
        </Link>
      </p>
    </form>
  );
}

export function ForgotForm() {
  const [state, action, pending] = useFormAction(forgotPasswordAction);
  return (
    <form onSubmit={action} className="space-y-4">
      <FormMessage state={state} />
      {!state?.ok && (
        <>
          <Field label="E-mail da conta" name="email" type="email" autoComplete="email" required error={fe(state, "email")} />
          <button className="btn btn-primary w-full" disabled={pending}>
            {pending ? "Enviando…" : "Enviar link de redefinição"}
          </button>
        </>
      )}
      <p className="text-center text-sm">
        <Link href="/entrar" className="font-semibold text-gold-400">
          Voltar ao login
        </Link>
      </p>
    </form>
  );
}

export function ResetForm() {
  const [state, action, pending] = useFormAction(resetPasswordAction);
  if (state?.ok) {
    return (
      <div className="space-y-4">
        <FormMessage state={state} />
        <Link href="/conta" className="btn btn-primary w-full">
          Ir para minha conta
        </Link>
      </div>
    );
  }
  return (
    <form onSubmit={action} className="space-y-4">
      <FormMessage state={state} />
      <PasswordField label="Nova senha" name="password" autoComplete="new-password" required minLength={8} hint="Mínimo de 8 caracteres, com letras e números" error={fe(state, "password")} />
      <PasswordField label="Confirmar nova senha" name="confirmPassword" autoComplete="new-password" required error={fe(state, "confirmPassword")} />
      <button className="btn btn-primary w-full" disabled={pending}>
        {pending ? "Salvando…" : "Salvar nova senha"}
      </button>
    </form>
  );
}
