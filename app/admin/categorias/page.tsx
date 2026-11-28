import { AdminHeader } from "@/components/admin/ui";
import { CategoryManager } from "@/components/admin/category-manager";
import { createClient } from "@/lib/supabase/server";
import type { Category } from "@/lib/types";

export const metadata = { title: "Categorias" };

export default async function AdminCategories() {
  const supabase = await createClient();
  const [{ data: categories }, { data: products }] = await Promise.all([
    supabase.from("categories").select("*").order("sort_order"),
    supabase.from("products").select("category_id"),
  ]);
  const counts: Record<string, number> = {};
  for (const p of (products ?? []) as { category_id: string | null }[]) if (p.category_id) counts[p.category_id] = (counts[p.category_id] ?? 0) + 1;
  return (
    <>
      <AdminHeader title="Categorias" subtitle="Organize os filtros do catálogo." />
      <CategoryManager categories={(categories as Category[]) ?? []} counts={counts} />
    </>
  );
}
