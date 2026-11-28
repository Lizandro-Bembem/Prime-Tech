import Link from "next/link";
import { Icon } from "@/components/icons";

export function Pagination({ page, totalPages, basePath, params }: { page: number; totalPages: number; basePath: string; params: Record<string, string | undefined> }) {
  if (totalPages <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== "pagina") sp.set(k, v);
    if (p > 1) sp.set("pagina", String(p));
    const qs = sp.toString();
    return `${basePath}${qs ? `?${qs}` : ""}`;
  };
  return (
    <nav className="mt-8 flex items-center justify-center gap-2" aria-label="Paginação">
      {page > 1 && (
        <Link href={href(page - 1)} className="btn btn-sm btn-ghost" rel="prev">
          <Icon name="chevron-left" size={16} /> Anterior
        </Link>
      )}
      <span className="px-3 text-sm text-muted">
        Página {page} de {totalPages}
      </span>
      {page < totalPages && (
        <Link href={href(page + 1)} className="btn btn-sm btn-ghost" rel="next">
          Próxima <Icon name="chevron-right" size={16} />
        </Link>
      )}
    </nav>
  );
}
