"use client";
import type { ReactNode } from "react";
import { ToastProvider } from "./toast";
import { PwaProvider } from "./pwa-provider";
import { CartProvider } from "./cart-provider";

export function Providers({ userId, children }: { userId: string | null; children: ReactNode }) {
  return (
    <ToastProvider>
      <PwaProvider userId={userId}>
        <CartProvider userId={userId}>{children}</CartProvider>
      </PwaProvider>
    </ToastProvider>
  );
}
