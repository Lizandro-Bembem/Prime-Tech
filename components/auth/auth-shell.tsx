import type { ReactNode } from "react";
import { LogoMark } from "@/components/logo";

export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="container-pt grid min-h-[calc(100dvh-180px)] place-items-center py-8">
      <div className="w-full max-w-md animate-fade-up">
        <div className="mb-6 text-center">
          <LogoMark size={56} className="mx-auto" />
          <h1 className="display mt-4 text-4xl font-bold">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-muted">{subtitle}</p>}
        </div>
        <div className="card p-6 md:p-8">{children}</div>
      </div>
    </div>
  );
}
