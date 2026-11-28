import Link from "next/link";
import { notFound } from "next/navigation";
import { AdminHeader } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/product-form";
import { Icon } from "@/components/icons";
import { getCategories, getProductById } from "@/lib/data";

export const metadata = { title: "Editar produto" };

export default async function EditProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [product, categories] = await Promise.all([getProductById(id), getCategories()]);
  if (!product) notFound();
  return (
    <>
      <AdminHeader
        title="Editar produto"
        subtitle={product.name}
        back="/admin/produtos"
        action={
          <Link href={`/produto/${product.slug}`} className="btn btn-sm btn-ghost" target="_blank">
            <Icon name="eye" size={16} /> Ver na loja
          </Link>
        }
      />
      <ProductForm product={product} categories={categories} />
    </>
  );
}
