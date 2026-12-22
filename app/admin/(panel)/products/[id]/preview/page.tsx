import { otherTrufflePlateIds } from "@/lib/truffle-collection";
import TruffleCollection from "@/components/product/TruffleCollection";
import { notFound } from "next/navigation";
import { getAdminProduct } from "@/lib/admin-data";
import TruffleProductInfo from "@/components/product/TruffleProductInfo";
import ProductImages from "@/components/product/ProductImages";

export default async function TrufflePreview({ params }: { params: Promise<{ id: string }> }) {
  const product = await getAdminProduct((await params).id);
  if (!product?.truffle_purchase_url) notFound();
  const siblings = await Promise.all(otherTrufflePlateIds(product.id).map(getAdminProduct));
  const plates = siblings.flatMap(plate => {
    if (!plate?.truffle_purchase_url || plate.publication_status === "archived") return [];
    const cover = plate.images.find((image: { is_primary: boolean }) => image.is_primary) ?? plate.images[0];
    return [{ id: plate.id, name: plate.name, price: plate.price, image: cover?.preview_url, href: `/admin/products/${plate.id}/preview` }];
  });
  return (
    <main>
      <p className="mb-6 font-body text-caption">Предпросмотр карточки · Только для администратора</p>
      <div className="grid gap-10 lg:grid-cols-2">
        <ProductImages images={product.images.map((image: { preview_url: string }) => image.preview_url)} name={product.name} />
        <TruffleProductInfo product={product} partnerUrl={product.truffle_purchase_url} />
      </div>
      <div className="mt-12"><TruffleCollection plates={plates} /></div>
    </main>
  );
}
