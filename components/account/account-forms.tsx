"use client";
import { useFormAction } from "@/lib/use-form-action";
import { useState, useTransition } from "react";
import { Field, FormMessage } from "@/components/auth/fields";
import { updatePreferencesAction, updateProfileAction } from "@/app/actions/auth";
import { useToast } from "@/components/toast";
import type { ActionResult, Topic } from "@/lib/types";

const fe = (s: ActionResult | null, k: string) => (s && !s.ok ? s.fields?.[k] : undefined);

export function ProfileForm({ username, fullName, phone, email }: { username: string; fullName: string; phone: string; email: string }) {
  const [state, action, pending] = useFormAction(updateProfileAction);
  return (
    <form onSubmit={action} className="space-y-4">
      <FormMessage state={state} />
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Nome completo" name="fullName" defaultValue={fullName} autoComplete="name" maxLength={120} />
        <Field label="Nome de usuário" name="username" defaultValue={username} autoCapitalize="none" required error={fe(state, "username")} />
        <Field label="Telefone (WhatsApp)" name="phone" defaultValue={phone} type="tel" inputMode="tel" required error={fe(state, "phone")} />
        <Field label="E-mail" name="email_ro" defaultValue={email} disabled hint="Para alterar o e-mail, fale com a loja." />
      </div>
      <button className="btn btn-primary" disabled={pending}>
        {pending ? "Salvando…" : "Salvar alterações"}
      </button>
    </form>
  );
}

const TOPICS: { value: Topic; label: string; hint: string }[] = [
  { value: "promocoes", label: "Promoções", hint: "Ofertas e descontos especiais" },
  { value: "novidades", label: "Novidades", hint: "Produtos que acabaram de chegar" },
  { value: "avisos", label: "Avisos da loja", hint: "Horários, feriados e comunicados" },
];

export function PreferencesForm({ pushEnabled, topics }: { pushEnabled: boolean; topics: Topic[] }) {
  const toast = useToast();
  const [enabled, setEnabled] = useState(pushEnabled);
  const [selected, setSelected] = useState<Topic[]>(topics);
  const [pending, start] = useTransition();

  const save = (nextEnabled: boolean, nextTopics: Topic[]) => {
    setEnabled(nextEnabled);
    setSelected(nextTopics);
    start(async () => {
      const r = await updatePreferencesAction({ pushEnabled: nextEnabled, topics: nextTopics });
      toast(r.ok ? r.message ?? "Salvo" : r.error, r.ok ? "success" : "error");
    });
  };

  return (
    <div className="space-y-3" aria-busy={pending}>
      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-white/[0.03] p-4">
        <span>
          <span className="block font-semibold">Receber notificações da loja</span>
          <span className="text-sm text-muted">Vale para todos os dispositivos em que você ativou as notificações.</span>
        </span>
        <input type="checkbox" className="h-6 w-6 accent-[var(--color-brand-500)]" checked={enabled} onChange={(e) => save(e.target.checked, selected)} />
      </label>
      <fieldset disabled={!enabled} className="grid gap-2 disabled:opacity-50 sm:grid-cols-3">
        <legend className="sr-only">Tipos de notificação</legend>
        {TOPICS.map((t) => (
          <label key={t.value} className="flex cursor-pointer items-start gap-3 rounded-xl border border-white/[0.07] p-3">
            <input
              type="checkbox"
              className="mt-1 h-5 w-5 accent-[var(--color-brand-500)]"
              checked={selected.includes(t.value)}
              onChange={(e) => save(enabled, e.target.checked ? [...selected, t.value] : selected.filter((x) => x !== t.value))}
            />
            <span>
              <span className="block text-sm font-semibold">{t.label}</span>
              <span className="text-xs text-muted">{t.hint}</span>
            </span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}
