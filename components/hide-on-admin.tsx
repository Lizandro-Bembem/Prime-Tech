"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** Oculta elementos da loja (ex.: rodapé) dentro do painel administrativo. */
export function HideOnAdmin({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return null;
  return <>{children}</>;
}
