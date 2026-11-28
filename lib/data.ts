import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { Category, Dispatch, Product, StoreSettings } from "@/lib/types";

export const PRODUCT_SELECT =
  "id, slug, name, brand, model, category_id, description, price, compare_at_price, stock_status, specs, additional_info, featured, active, created_at, updated_at, category:categories(id, slug, name, icon), images:product_images(id, url, storage_path, alt, sort_order)";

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

export const getSettings = cache(async (): Promise<StoreSettings> => {
  if (!isSupabaseConfigured) return DEFAULT_SETTINGS;
  const supabase = await createClient();
  const { data } = await supabase.from("store_settings").select("*").eq("id", 1).maybeSingle();
  return (data as StoreSettings) ?? DEFAULT_SETTINGS;
});

export const getCategories = cache(async (): Promise<Category[]> => {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data } = await supabase.from("categories").select("id, slug, name, description, icon, sort_order").order("sort_order");
  return (data as Category[]) ?? [];
});

export const getCategoryCounts = cache(async (): Promise<Record<string, number>> => {
  if (!isSupabaseConfigured) return {};
  const supabase = await createClient();
  const { data } = await supabase.from("products").select("category_id").eq("active", true);
  const out: Record<string, number> = {};
  for (const r of (data ?? []) as { category_id: string | null }[]) {
    if (r.category_id) out[r.category_id] = (out[r.category_id] ?? 0) + 1;
  }
  return out;
});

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

export async function searchProducts(query: ProductQuery): Promise<{ products: Product[]; total: number }> {
  if (!isSupabaseConfigured) return { products: [], total: 0 };
  const supabase = await createClient();
  const perPage = query.perPage ?? 24;
  const page = Math.max(1, query.page ?? 1);
  let req = supabase
    .rpc(
      "search_products",
      { p_query: query.q?.slice(0, 80) || null, p_category: query.category || null, p_only_available: !!query.available },
      { count: "exact" },
    )
    .select(PRODUCT_SELECT)
    .eq("active", true); // catálogo público: só ativos, inclusive para administradores logados
  if (query.brand) req = req.ilike("brand", query.brand.replace(/[%_]/g, ""));

  switch (query.sort) {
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
    return { products: [], total: 0 };
  }
  return { products: asRows(data).map(normalize), total: count ?? 0 };
}

export async function getBrands(category?: string): Promise<string[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data } = await supabase.rpc("search_products", { p_query: null, p_category: category || null, p_only_available: false }).select("brand");
  const set = new Set<string>();
  for (const r of (data ?? []) as { brand: string | null }[]) if (r.brand) set.add(r.brand.trim());
  return [...set].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export async function getFeaturedProducts(limit = 8): Promise<Product[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("active", true)
    .eq("featured", true)
    .order("updated_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map(normalize);
}

export async function getLatestProducts(limit = 8): Promise<Product[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("active", true)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data ?? []).map(normalize);
}

export const getProductBySlug = cache(async (slug: string): Promise<Product | null> => {
  if (!isSupabaseConfigured) return null;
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

export async function getRelatedProducts(p: Product, limit = 4): Promise<Product[]> {
  if (!isSupabaseConfigured || !p.category_id) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select(PRODUCT_SELECT)
    .eq("active", true)
    .eq("category_id", p.category_id)
    .neq("id", p.id)
    .limit(limit);
  return (data ?? []).map(normalize);
}

export async function getDispatches(limit = 50): Promise<Dispatch[]> {
  if (!isSupabaseConfigured) return [];
  const supabase = await createClient();
  const { data } = await supabase
    .from("notification_dispatches")
    .select("*")
    .order("sent_at", { ascending: false })
    .limit(limit);
  return (data as Dispatch[]) ?? [];
}

export { normalize as normalizeProduct };
