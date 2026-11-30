import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createClient as createSupabase } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/env";
import type { Category, Dispatch, Product, StoreSettings } from "@/lib/types";

export const PRODUCT_SELECT =
  "id, slug, name, brand, model, category_id, description, price, compare_at_price, stock_status, specs, additional_info, featured, active, created_at, updated_at, category:categories(id, slug, name, icon), images:product_images(id, url, storage_path, alt, sort_order)";

/**
 * Cache de dados PÚBLICOS (catálogo, configurações, avisos). O servidor do site e o
 * banco ficam em regiões diferentes; reaproveitar as consultas deixa as páginas
 * rápidas. Toda alteração feita no painel invalida a etiqueta correspondente
 * (revalidateTag), então as mudanças continuam aparecendo na hora.
 */
export const TAGS = { settings: "settings", categories: "categories", products: "products", dispatches: "dispatches" } as const;
// As alterações do painel já renovam o cache na hora (revalidateTag); este prazo é só uma segurança.
const REVALIDATE = 3600;

/** Cliente sem cookies (visitante anônimo) — seguro para cache compartilhado; respeita o RLS público. */
function publicClient() {
  return createSupabase(SUPABASE_URL, SUPABASE_ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
}

const DEFAULT_SETTINGS: StoreSettings = {
  store_name: "Prime Tech",
  tagline: "Acessórios • Tecnologia",
  whatsapp_number: null,
  whatsapp_link: "https://wa.me/message/WTMZX7RGGERII1",
  instagram_handle: "primetech.ssa",
  address: "Av. Engenheiro Raymundo Carlos Nery – Cajazeiras X",
  address_reference: "Rótula da Feirinha, em cima da Eita Bixo",
  city: "Salvador – BA",
  opening_hours: null,
  contact_email: null,
  about: "Qualidade + preço justo. Proteja e personalize seu celular. Atendimento local e pedidos pelo WhatsApp.",
  logo_url: null,
};

function normalize(p: Record<string, unknown>): Product {
  const prod = p as unknown as Product;
  return {
    ...prod,
    price: Number(prod.price),
    compare_at_price: prod.compare_at_price == null ? null : Number(prod.compare_at_price),
    specs: Array.isArray(prod.specs) ? prod.specs : [],
    images: [...(prod.images ?? [])].sort((a, b) => a.sort_order - b.sort_order),
  };
}

/** Respostas de RPC podem vir tipadas como objeto único ou lista; normaliza para lista. */
export function asRows(data: unknown): Record<string, unknown>[] {
  if (!data) return [];
  return (Array.isArray(data) ? data : [data]) as Record<string, unknown>[];
}

// ---------------------------------------------------------------- CONFIGURAÇÕES
const cachedSettings = unstable_cache(
  async (): Promise<StoreSettings> => {
    const { data } = await publicClient().from("store_settings").select("*").eq("id", 1).maybeSingle();
    return (data as StoreSettings) ?? DEFAULT_SETTINGS;
  },
  ["store-settings"],
  { tags: [TAGS.settings], revalidate: REVALIDATE },
);
export const getSettings = cache(async (): Promise<StoreSettings> => (isSupabaseConfigured ? cachedSettings() : DEFAULT_SETTINGS));

// ---------------------------------------------------------------- CATEGORIAS
const cachedCategories = unstable_cache(
  async (): Promise<Category[]> => {
    const { data } = await publicClient().from("categories").select("id, slug, name, description, icon, sort_order").order("sort_order");
    return (data as Category[]) ?? [];
  },
  ["categories"],
  { tags: [TAGS.categories], revalidate: REVALIDATE },
);
export const getCategories = cache(async (): Promise<Category[]> => (isSupabaseConfigured ? cachedCategories() : []));

const cachedCategoryCounts = unstable_cache(
  async (): Promise<Record<string, number>> => {
    const { data } = await publicClient().from("products").select("category_id").eq("active", true);
    const out: Record<string, number> = {};
    for (const r of (data ?? []) as { category_id: string | null }[]) if (r.category_id) out[r.category_id] = (out[r.category_id] ?? 0) + 1;
    return out;
  },
  ["category-counts"],
  { tags: [TAGS.products, TAGS.categories], revalidate: REVALIDATE },
);
export const getCategoryCounts = cache(async (): Promise<Record<string, number>> => (isSupabaseConfigured ? cachedCategoryCounts() : {}));

// ---------------------------------------------------------------- PRODUTOS
export type SortKey = "novidades" | "menor-preco" | "maior-preco" | "nome" | "destaques";
export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: "novidades", label: "Novidades" },
  { value: "destaques", label: "Destaques" },
  { value: "menor-preco", label: "Menor preço" },
  { value: "maior-preco", label: "Maior preço" },
  { value: "nome", label: "Nome (A–Z)" },
];

export interface ProductQuery {
  q?: string;
  category?: string;
  sort?: SortKey;
  available?: boolean;
  brand?: string;
  page?: number;
  perPage?: number;
}

const cachedSearch = unstable_cache(
  async (q: string, category: string, sort: string, brand: string, available: boolean, page: number, perPage: number) => {
    let req = publicClient()
      .rpc("search_products", { p_query: q || null, p_category: category || null, p_only_available: available }, { count: "exact" })
      .select(PRODUCT_SELECT)
      .eq("active", true);
    if (brand) req = req.ilike("brand", brand.replace(/[%_]/g, ""));
    switch (sort) {
      case "menor-preco":
        req = req.order("price", { ascending: true });
        break;
      case "maior-preco":
        req = req.order("price", { ascending: false });
        break;
      case "nome":
        req = req.order("name", { ascending: true });
        break;
      case "destaques":
        req = req.order("featured", { ascending: false }).order("created_at", { ascending: false });
        break;
      default:
        req = req.order("created_at", { ascending: false });
    }
    const from = (page - 1) * perPage;
    const { data, count, error } = await req.range(from, from + perPage - 1);
    if (error) {
      console.error("[searchProducts]", error.message);
      return { products: [] as Product[], total: 0 };
    }
    return { products: asRows(data).map(normalize), total: count ?? 0 };
  },
  ["search-products"],
  { tags: [TAGS.products], revalidate: REVALIDATE },
);

export async function searchProducts(query: ProductQuery): Promise<{ products: Product[]; total: number }> {
  if (!isSupabaseConfigured) return { products: [], total: 0 };
  return cachedSearch(
    (query.q ?? "").slice(0, 80).trim(),
    query.category ?? "",
    query.sort ?? "novidades",
    query.brand ?? "",
    !!query.available,
    Math.max(1, query.page ?? 1),
    query.perPage ?? 24,
  );
}

const cachedBrands = unstable_cache(
  async (category: string): Promise<string[]> => {
    const { data } = await publicClient()
      .rpc("search_products", { p_query: null, p_category: category || null, p_only_available: false })
      .select("brand")
      .eq("active", true);
    const set = new Set<string>();
    for (const r of asRows(data) as { brand: string | null }[]) if (r.brand) set.add(r.brand.trim());
    return [...set].sort((a, b) => a.localeCompare(b, "pt-BR"));
  },
  ["brands"],
  { tags: [TAGS.products], revalidate: REVALIDATE },
);
export async function getBrands(category?: string): Promise<string[]> {
  return isSupabaseConfigured ? cachedBrands(category ?? "") : [];
}

const cachedFeatured = unstable_cache(
  async (limit: number): Promise<Product[]> => {
    const { data } = await publicClient().from("products").select(PRODUCT_SELECT).eq("active", true).eq("featured", true).order("updated_at", { ascending: false }).limit(limit);
    return (data ?? []).map(normalize);
  },
  ["featured"],
  { tags: [TAGS.products], revalidate: REVALIDATE },
);
export async function getFeaturedProducts(limit = 8): Promise<Product[]> {
  return isSupabaseConfigured ? cachedFeatured(limit) : [];
}

const cachedLatest = unstable_cache(
  async (limit: number): Promise<Product[]> => {
    const { data } = await publicClient().from("products").select(PRODUCT_SELECT).eq("active", true).order("created_at", { ascending: false }).limit(limit);
    return (data ?? []).map(normalize);
  },
  ["latest"],
  { tags: [TAGS.products], revalidate: REVALIDATE },
);
export async function getLatestProducts(limit = 8): Promise<Product[]> {
  return isSupabaseConfigured ? cachedLatest(limit) : [];
}

const cachedProductBySlug = unstable_cache(
  async (slug: string): Promise<Product | null> => {
    const { data } = await publicClient().from("products").select(PRODUCT_SELECT).eq("slug", slug).eq("active", true).maybeSingle();
    return data ? normalize(data) : null;
  },
  ["product-by-slug"],
  { tags: [TAGS.products], revalidate: REVALIDATE },
);

/** Produto ativo (cache). Produto oculto só é carregado para administradores logados (sem cache). */
export const getProductBySlug = cache(async (slug: string): Promise<Product | null> => {
  if (!isSupabaseConfigured) return null;
  const hit = await cachedProductBySlug(slug);
  if (hit) return hit;
  const supabase = await createClient();
  const { data } = await supabase.from("products").select(PRODUCT_SELECT).eq("slug", slug).maybeSingle();
  return data ? normalize(data) : null;
});

export async function getProductById(id: string): Promise<Product | null> {
  if (!isSupabaseConfigured) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("products").select(PRODUCT_SELECT).eq("id", id).maybeSingle();
  return data ? normalize(data) : null;
}

const cachedRelated = unstable_cache(
  async (id: string, categoryId: string, limit: number): Promise<Product[]> => {
    const { data } = await publicClient().from("products").select(PRODUCT_SELECT).eq("active", true).eq("category_id", categoryId).neq("id", id).limit(limit);
    return (data ?? []).map(normalize);
  },
  ["related"],
  { tags: [TAGS.products], revalidate: REVALIDATE },
);
export async function getRelatedProducts(p: Product, limit = 4): Promise<Product[]> {
  if (!isSupabaseConfigured || !p.category_id) return [];
  return cachedRelated(p.id, p.category_id, limit);
}

// ---------------------------------------------------------------- AVISOS
const cachedDispatches = unstable_cache(
  async (limit: number): Promise<Dispatch[]> => {
    const { data } = await publicClient().from("notification_dispatches").select("*").order("sent_at", { ascending: false }).limit(limit);
    return (data as Dispatch[]) ?? [];
  },
  ["dispatches"],
  { tags: [TAGS.dispatches], revalidate: REVALIDATE },
);
export async function getDispatches(limit = 50): Promise<Dispatch[]> {
  return isSupabaseConfigured ? cachedDispatches(limit) : [];
}

export { normalize as normalizeProduct };
