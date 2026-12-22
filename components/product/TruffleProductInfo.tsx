import { formatPrice } from "@/lib/format-price";
import { truffleBadge } from "@/lib/product-badge";
import { bindPrepositions } from "@/lib/typography";
import type { Product } from "@/types";
import TruffleCollectionDescription from "./TruffleCollectionDescription";
import TruffleOrderDetails from "./TruffleOrderDetails";
import ProductSpecs from "./ProductSpecs";

export default function TruffleProductInfo({ product, partnerUrl }: { product: Product; partnerUrl: string }) {
  return (
    <section className="min-w-0 flex flex-col gap-8">
      <div className="space-y-3">
        <p className="inline-block rounded-full bg-stone-100 px-3 py-1 font-body text-caption uppercase tracking-wide text-stone-700">
          {bindPrepositions(truffleBadge)}
        </p>
        <h1 className="font-display text-section leading-tight text-stone-900">{bindPrepositions(product.name)}</h1>
        <p className="font-body text-copy">{formatPrice(product.price)}</p>
      </div>
      {product.description && <p className="font-body text-copy leading-relaxed whitespace-pre-wrap">{bindPrepositions(product.description)}</p>}
      <TruffleCollectionDescription productId={product.id} />
      <ProductSpecs product={product} />
      <div className="flex flex-col gap-3 pt-2"><TruffleOrderDetails partnerUrl={partnerUrl} /></div>
    </section>
  );
}
