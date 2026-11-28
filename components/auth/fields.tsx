"use client";
import { useState, type InputHTMLAttributes } from "react";
import { Icon } from "@/components/icons";
import type { ActionResult } from "@/lib/types";

export function Field({
  label,
  name,
  error,
  hint,
  ...rest
}: { label: string; name: string; error?: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div className="field">
      <label className="label" htmlFor={name}>
        {label}
      </label>
      <input id={name} name={name} className="input" aria-invalid={!!error} aria-describedby={error ? `${name}-err` : undefined} {...rest} />
      {error ? (
        <p id={`${name}-err`} className="field-error">
          {error}
        </p>
      ) : (
        hint && <p className="hint">{hint}</p>
      )}
    </div>
  );
}

export function PasswordField({ label, name, error, hint, ...rest }: { label: string; name: string; error?: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="field">
      <label className="label" htmlFor={name}>
        {label}
      </label>
      <div className="relative">
        <input id={name} name={name} type={show ? "text" : "password"} className="input pr-12" aria-invalid={!!error} {...rest} />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          className="absolute right-1.5 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-lg text-subtle hover:text-white"
          aria-label={show ? "Ocultar senha" : "Mostrar senha"}
        >
          <Icon name={show ? "eye-off" : "eye"} size={18} />
        </button>
      </div>
      {error ? <p className="field-error">{error}</p> : hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export function FormMessage({ state }: { state: ActionResult | null }) {
  if (!state) return null;
  if (state.ok)
    return state.message ? (
      <div className="flex gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200" role="status">
        <Icon name="check" size={18} className="mt-0.5 shrink-0" /> {state.message}
      </div>
    ) : null;
  return (
    <div className="flex gap-2 rounded-xl border border-brand-500/40 bg-brand-500/10 p-3 text-sm text-brand-200" role="alert">
      <Icon name="alert" size={18} className="mt-0.5 shrink-0" /> {state.error}
    </div>
  );
}
