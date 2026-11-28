"use client";
import { startTransition, useActionState, type FormEvent } from "react";

/**
 * Igual ao useActionState, mas envia pelo onSubmit em vez da prop `action`.
 * Assim o React NÃO limpa o formulário quando o servidor devolve um erro de
 * validação — o cliente corrige só o campo errado em vez de digitar tudo de novo.
 */
export function useFormAction<S>(action: (state: S | null, payload: FormData) => Promise<S>) {
  const [state, dispatch, pending] = useActionState<S | null, FormData>(action, null);
  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    startTransition(() => dispatch(fd));
  };
  return [state, onSubmit, pending] as const;
}
