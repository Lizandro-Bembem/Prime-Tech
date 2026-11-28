"use client";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { Icon } from "./icons";

type Tone = "success" | "error" | "info";
interface Toast {
  id: number;
  text: string;
  tone: Tone;
  action?: { label: string; onClick: () => void };
}

const ToastCtx = createContext<(text: string, tone?: Tone, action?: Toast["action"]) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, tone: Tone = "success", action?: Toast["action"]) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-2), { id, text, tone, action }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), action ? 8000 : 3200);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div
        className="pointer-events-none fixed inset-x-0 z-[80] flex flex-col items-center gap-2 px-4"
        style={{ bottom: "calc(var(--tabbar-h) + var(--safe-bottom) + 14px)" }}
        role="status"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="card pointer-events-auto flex w-full max-w-md animate-fade-up items-center gap-3 px-4 py-3 text-sm"
          >
            <span
              className={
                t.tone === "error" ? "text-brand-400" : t.tone === "info" ? "text-gold-400" : "text-emerald-400"
              }
            >
              <Icon name={t.tone === "error" ? "alert" : t.tone === "info" ? "info" : "check"} size={18} />
            </span>
            <span className="flex-1">{t.text}</span>
            {t.action && (
              <button className="btn btn-sm btn-ghost" onClick={t.action.onClick}>
                {t.action.label}
              </button>
            )}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);
