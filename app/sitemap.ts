import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { SITE_URL, SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/env";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const pages: MetadataRoute.Sitemap = ["", "/catalogo", "/categorias", "/permutas", "/notificacoes"].map((p) => ({
    url: `${SITE_URL}${p}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: p === "" ? 1 : 0.8,
  }));
  if (!isSupabaseConfigured) return pages;
  const db = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const [{ data: products }, { data: categories }] = await Promise.all([
    db.from("products").select("slug, updated_at").eq("active", true).limit(5000),
    db.from("categories").select("slug"),
  ]);
  return [
    ...pages,
    ...(categories ?? []).map((c) => ({ url: `${SITE_URL}/categorias/${c.slug}`, lastModified: now, priority: 0.7 })),
    ...(products ?? []).map((p) => ({ url: `${SITE_URL}/produto/${p.slug}`, lastModified: new Date(p.updated_at), priority: 0.9 })),
  ];
}
