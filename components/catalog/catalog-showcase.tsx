"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Showcase3D } from "@/components/showcase/showcase-3d";

/** Vitrine 3D integrada ao catálogo: o botão de cada cena filtra a categoria. */
export function CatalogShowcase({ counts }: { counts: Record<string, number> }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <Showcase3D
      variant="catalog"
      counts={counts}
      onSelectCategory={(slug) => {
        const next = new URLSearchParams(params.toString());
        next.set("categoria", slug);
        next.delete("pagina");
        router.replace(`${pathname}?${next.toString()}`, { scroll: false });
        document.getElementById("resultados")?.scrollIntoView({ behavior: "smooth", block: "start" });
      }}
    />
  );
}
