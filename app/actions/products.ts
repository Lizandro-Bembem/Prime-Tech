"use server";
import { revalidatePath, revalidateTag } from "next/cache";
import { assertAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { audit, errorMessage } from "@/lib/audit";
import { categorySchema, fieldErrors, productSchema } from "@/lib/validation";
import { slugify } from "@/lib/format";
import type { ActionResult } from "@/lib/types";

function revalidateCatalog(slug?: string) {
  revalidateTag("products");
  revalidateTag("categories");
  revalidatePath("/");
  revalidatePath("/catalogo");
  revalidatePath("/categorias", "layout");
  if (slug) revalidatePath(`/produto/${slug}`);
  revalidatePath("/admin/produtos");
}

export async function saveProductAction(id: string | null, input: unknown): Promise<ActionResult<{ id: string; slug: string }>> {
  try {
    const { user } = await assertAdmin();
    const parsed = productSchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Verifique os campos destacados", fields: fieldErrors(parsed.error) };
    const d = parsed.data;
    const supabase = await createClient();

    // slug único
    let slug = d.slug;
    const { data: clash } = await supabase.from("products").select("id").eq("slug", slug).maybeSingle();
    if (clash && clash.id !== id) slug = `${slug}-${Math.random().toString(36).slice(2, 6)}`;

    const row = {
      slug,
      name: d.name,
      brand: d.brand || null,
      model: d.model || null,
      category_id: d.categoryId,
      description: d.description || null,
      price: d.price,
      compare_at_price: d.compareAtPrice,
      stock_status: d.stockStatus,
      specs: d.specs,
      additional_info: d.additionalInfo || null,
      featured: d.featured,
      active: d.active,
    };

    let productId = id;
    let oldSlug: string | undefined;
    if (id) {
      const { data: prev } = await supabase.from("products").select("slug").eq("id", id).maybeSingle();
      if (!prev) return { ok: false, error: "Produto não encontrado" };
      oldSlug = prev.slug;
      const { error } = await supabase.from("products").update(row).eq("id", id);
      if (error) throw error;
    } else {
      const { data, error } = await supabase.from("products").insert({ ...row, created_by: user.id }).select("id").single();
      if (error) throw error;
      productId = data.id;
    }

    // imagens: substitui a lista e remove do storage as que saíram
    const { data: oldImages } = await supabase.from("product_images").select("storage_path").eq("product_id", productId!);
    const keep = new Set(d.images.map((i) => i.path).filter(Boolean));
    const removed = (oldImages ?? []).map((i) => i.storage_path).filter((p): p is string => !!p && !keep.has(p));
    await supabase.from("product_images").delete().eq("product_id", productId!);
    if (d.images.length) {
      const { error } = await supabase.from("product_images").insert(
        d.images.map((img, i) => ({ product_id: productId, url: img.url, storage_path: img.path ?? null, alt: img.alt || d.name, sort_order: i })),
      );
      if (error) throw error;
    }
    if (removed.length) await supabase.storage.from("product-images").remove(removed);

    await audit(user.id, id ? "product.update" : "product.create", productId, { name: d.name, price: d.price });
    revalidateCatalog(slug);
    if (oldSlug && oldSlug !== slug) revalidatePath(`/produto/${oldSlug}`);
    return { ok: true, message: id ? "Produto atualizado" : "Produto cadastrado", data: { id: productId!, slug } };
  } catch (e) {
    console.error("[saveProduct]", e);
    return { ok: false, error: errorMessage(e, "Não foi possível salvar o produto") };
  }
}

export async function quickUpdateProductAction(
  id: string,
  patch: { featured?: boolean; active?: boolean; stock_status?: string },
): Promise<ActionResult> {
  try {
    const { user } = await assertAdmin();
    const allowed: Record<string, unknown> = {};
    if (typeof patch.featured === "boolean") allowed.featured = patch.featured;
    if (typeof patch.active === "boolean") allowed.active = patch.active;
    if (patch.stock_status && ["in_stock", "low_stock", "out_of_stock", "on_order"].includes(patch.stock_status)) allowed.stock_status = patch.stock_status;
    if (!Object.keys(allowed).length) return { ok: false, error: "Nada para atualizar" };
    const supabase = await createClient();
    const { data, error } = await supabase.from("products").update(allowed).eq("id", id).select("slug").single();
    if (error) throw error;
    await audit(user.id, "product.quick_update", id, allowed);
    revalidateCatalog(data.slug);
    return { ok: true, message: "Atualizado" };
  } catch (e) {
    return { ok: false, error: errorMessage(e, "Não foi possível atualizar") };
  }
}

export async function deleteProductAction(id: string): Promise<ActionResult> {
  try {
    const { user } = await assertAdmin();
    const supabase = await createClient();
    const { data: product } = await supabase.from("products").select("slug, name, images:product_images(storage_path)").eq("id", id).maybeSingle();
    if (!product) return { ok: false, error: "Produto não encontrado" };
    const paths = ((product.images ?? []) as { storage_path: string | null }[]).map((i) => i.storage_path).filter((p): p is string => !!p);
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) throw error;
    if (paths.length) await supabase.storage.from("product-images").remove(paths);
    await audit(user.id, "product.delete", id, { name: product.name });
    revalidateCatalog(product.slug);
    return { ok: true, message: "Produto excluído" };
  } catch (e) {
    return { ok: false, error: errorMessage(e, "Não foi possível excluir") };
  }
}

// ---------------------------------------------------------------- CATEGORIAS
export async function saveCategoryAction(id: string | null, input: unknown): Promise<ActionResult> {
  try {
    const { user } = await assertAdmin();
    const parsed = categorySchema.safeParse(input);
    if (!parsed.success) return { ok: false, error: "Verifique os campos", fields: fieldErrors(parsed.error) };
    const d = parsed.data;
    const row = { name: d.name, slug: slugify(d.slug || d.name), description: d.description || null, icon: d.icon, sort_order: d.sortOrder };
    const supabase = await createClient();
    const { error } = id ? await supabase.from("categories").update(row).eq("id", id) : await supabase.from("categories").insert(row);
    if (error) {
      if (error.code === "23505") return { ok: false, error: "Já existe uma categoria com esse endereço (slug)" };
      throw error;
    }
    await audit(user.id, id ? "category.update" : "category.create", id, row);
    revalidateCatalog();
    revalidatePath("/admin/categorias");
    return { ok: true, message: "Categoria salva" };
  } catch (e) {
    return { ok: false, error: errorMessage(e, "Não foi possível salvar a categoria") };
  }
}

export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  try {
    const { user } = await assertAdmin();
    const supabase = await createClient();
    const { count } = await supabase.from("products").select("id", { count: "exact", head: true }).eq("category_id", id);
    if (count) return { ok: false, error: `Mova os ${count} produto(s) desta categoria antes de excluí-la` };
    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) throw error;
    await audit(user.id, "category.delete", id);
    revalidateCatalog();
    revalidatePath("/admin/categorias");
    return { ok: true, message: "Categoria excluída" };
  } catch (e) {
    return { ok: false, error: errorMessage(e, "Não foi possível excluir") };
  }
}
