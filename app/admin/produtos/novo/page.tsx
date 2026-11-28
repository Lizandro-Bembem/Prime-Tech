import { AdminHeader } from "@/components/admin/ui";
import { ProductForm } from "@/components/admin/product-form";
import { getCategories } from "@/lib/data";

export const metadata = { title: "Novo produto" };

export default async function NewProductPage() {
  const categories = await getCategories();
  return (
    <>
      <AdminHeader title="Novo produto" back="/admin/produtos" />
      <ProductForm categories={categories} />
    </>
  );
}
