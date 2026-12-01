import "server-only";
import { headers } from "next/headers";

// Limitador simples em memória (por instância). Complementa os limites do
// próprio Supabase Auth contra tentativas repetidas de senha.
const buckets = new Map<string, { count: number; reset: number }>();

export async function clientIp(): Promise<string> {
  const h = await headers();
  // Na Netlify, x-nf-client-connection-ip vem da própria plataforma e não pode ser
  // forjado pelo visitante (o primeiro item de x-forwarded-for pode).
  return h.get("x-nf-client-connection-ip") || h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export function rateLimit(key: string, max: number, windowMs: number): boolean {
  const now = Date.now();
  const b = buckets.get(key);
  if (!b || b.reset < now) {
    buckets.set(key, { count: 1, reset: now + windowMs });
    if (buckets.size > 5000) for (const [k, v] of buckets) if (v.reset < now) buckets.delete(k);
    return true;
  }
  b.count++;
  return b.count <= max;
}
