import { notFound } from "next/navigation";
import { randomUUID } from "node:crypto";
import { getAdminProduct } from "@/lib/admin-data";
import { requireAdmin } from "@/lib/auth";
import { getCategories } from "@/lib/products";
import Link from "next/link";
import ProductEditor from "@/components/admin/ProductEditor";
export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const product = id === "new" ? null : await getAdminProduct(id);
  if (id !== "new" && !product) notFound();
  const categories = await getCategories();
  return (
    <>
      {product?.truffle_purchase_url && (
        <Link className="mb-4 inline-block underline" href={`/admin/products/${id}/preview`}>
          Предпросмотр карточки «Трюфеля»
        </Link>
      )}
      <ProductEditor
        id={product?.id ?? randomUUID()}
        product={product}
        categories={categories}
      />
    </>
  );
}
