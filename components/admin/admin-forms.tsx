"use client";
import { useFormAction } from "@/lib/use-form-action";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Field, FormMessage, PasswordField } from "@/components/auth/fields";
import { Icon } from "@/components/icons";
import { createAdminAction, promoteUserAction, removeAdminAction } from "@/app/actions/admins";
import type { ActionResult } from "@/lib/types";

const fe = (s: ActionResult | null, k: string) => (s && !s.ok ? s.fields?.[k] : undefined);

function useRefreshOnSuccess(state: ActionResult | null, after?: () => void) {
  const router = useRouter();
  useEffect(() => {
    if (state?.ok) {
      router.refresh();
      after?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
}

export function CreateAdminForm() {
  const [state, action, pending] = useFormAction(createAdminAction);
  const [key, setKey] = useState(0);
  useRefreshOnSuccess(state, () => setKey((k) => k + 1));
  return (
    <form onSubmit={action} key={key} className="space-y-4">
      <FormMessage state={state} />
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Nome completo" name="fullName" required autoComplete="off" error={fe(state, "fullName")} />
        <Field label="Nome de usuário" name="username" required autoCapitalize="none" autoComplete="off" error={fe(state, "username")} />
        <Field label="E-mail" name="email" type="email" required autoComplete="off" error={fe(state, "email")} />
        <Field label="Telefone" name="phone" type="tel" required inputMode="tel" autoComplete="off" error={fe(state, "phone")} />
        <PasswordField label="Senha do novo administrador" name="password" required autoComplete="new-password" hint="Mínimo de 8 caracteres, com letras e números" error={fe(state, "password")} />
      </div>
      <div className="rounded-xl border border-gold-500/30 bg-gold-500/5 p-4">
        <PasswordField
          label="Confirme a SUA senha (administrador principal)"
          name="confirmPrimaryPassword"
          required
          autoComplete="current-password"
          error={fe(state, "confirmPrimaryPassword")}
        />
      </div>
      <button className="btn btn-primary" disabled={pending}>
        <Icon name="plus" size={18} /> {pending ? "Criando…" : "Adicionar administrador"}
      </button>
    </form>
  );
}

export function PromoteForm() {
  const [state, action, pending] = useFormAction(promoteUserAction);
  const [key, setKey] = useState(0);
  useRefreshOnSuccess(state, () => setKey((k) => k + 1));
  return (
    <form onSubmit={action} key={key} className="space-y-4">
      <FormMessage state={state} />
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Usuário ou e-mail da conta" name="identifier" required autoCapitalize="none" error={fe(state, "identifier")} />
        <PasswordField label="Confirme a SUA senha" name="confirmPrimaryPassword" required autoComplete="current-password" error={fe(state, "confirmPrimaryPassword")} />
      </div>
      <button className="btn btn-ghost" disabled={pending}>
        <Icon name="shield" size={18} /> {pending ? "Promovendo…" : "Promover a administrador"}
      </button>
    </form>
  );
}

export function RemoveAdminButton({ targetId, name }: { targetId: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useFormAction(removeAdminAction);
  useRefreshOnSuccess(state, () => setOpen(false));
  if (!open)
    return (
      <button className="btn btn-sm btn-danger" onClick={() => setOpen(true)}>
        Remover acesso
      </button>
    );
  return (
    <form onSubmit={action} className="mt-3 w-full space-y-3 rounded-xl border border-brand-500/30 bg-brand-500/5 p-4">
      <p className="text-sm">
        Remover o acesso administrativo de <b>{name}</b>? A conta continuará existindo como conta de cliente.
      </p>
      <FormMessage state={state && !state.ok ? state : null} />
      <input type="hidden" name="targetId" value={targetId} />
      <PasswordField label="Autorize com a sua senha" name="confirmPassword" required autoComplete="current-password" error={fe(state, "confirmPassword")} />
      <div className="flex gap-2">
        <button className="btn btn-sm btn-danger" disabled={pending}>
          {pending ? "Removendo…" : "Confirmar remoção"}
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setOpen(false)}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
