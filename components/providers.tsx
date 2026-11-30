"use client";
import type { ReactNode } from "react";
import { ToastProvider } from "./toast";
import { PwaProvider } from "./pwa-provider";
import { CartProvider } from "./cart-provider";
import { KeyboardWatcher } from "./keyboard-watcher";

export function Providers({ userId, children }: { userId: string | null; children: ReactNode }) {
  return (
    <ToastProvider>
      <KeyboardWatcher />
      <PwaProvider userId={userId}>
        <CartProvider userId={userId}>{children}</CartProvider>
      </PwaProvider>
    </ToastProvider>
  );
}
