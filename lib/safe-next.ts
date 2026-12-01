/**
 * Caminho interno seguro para redirecionar depois do login/confirmação.
 * Bloqueia endereços externos, inclusive variações como "/\evil.com" ou
 * "/<tab>/evil.com", que o navegador interpreta como "//evil.com".
 */
export function safeNext(next: unknown, fallback = "/conta"): string {
  if (typeof next !== "string" || !next.startsWith("/")) return fallback;
  try {
    const base = "http://interno.local";
    const url = new URL(next, base);
    if (url.origin !== base) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
