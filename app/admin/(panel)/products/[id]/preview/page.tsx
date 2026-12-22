import { notFound } from "next/navigation";
import { getAdminProduct } from "@/lib/admin-data";
import TruffleProductInfo from "@/components/product/TruffleProductInfo";
import ProductImages from "@/components/product/ProductImages";

export default async function TrufflePreview({ params }: { params: Promise<{ id: string }> }) {
  const product = await getAdminProduct((await params).id);
  if (!product?.truffle_purchase_url) notFound();
  return (
    <main>
      <p className="mb-6 font-body text-caption">Предпросмотр карточки · Только для администратора</p>
      <div className="grid gap-10 lg:grid-cols-2">
        <ProductImages images={product.images.map((image: { preview_url: string }) => image.preview_url)} name={product.name} />
        <TruffleProductInfo product={product} partnerUrl={product.truffle_purchase_url} />
      </div>
    </main>
  );
}
