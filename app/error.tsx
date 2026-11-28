"use client";
import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div className="container-pt grid min-h-[60vh] place-items-center text-center">
      <div>
        <h1 className="display text-4xl font-bold">Algo deu errado</h1>
        <p className="mt-2 text-muted">Tente novamente em instantes.</p>
        <button className="btn btn-primary mt-6" onClick={reset}>
          Tentar novamente
        </button>
      </div>
    </div>
  );
}
