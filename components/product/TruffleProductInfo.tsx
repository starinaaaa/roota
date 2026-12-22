import { formatPrice } from "@/lib/format-price";
import { truffleBadge } from "@/lib/product-badge";
import { bindPrepositions } from "@/lib/typography";
import type { Product } from "@/types";
import TruffleCollectionDescription from "./TruffleCollectionDescription";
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
      <div className="space-y-4">
        <a href={partnerUrl} className="store-control block bg-stone-900 px-6 py-4 text-center font-body text-ui uppercase tracking-wide text-white hover:bg-stone-700">
          Купить у партнёра
        </a>
        <p className="font-body text-ui leading-relaxed text-stone-600">
          {bindPrepositions("Заказ и оплату оформляет наш партнёр — центр помощи «Трюфель». Условия доставки, оплаты и возврата можно посмотреть ")}
          <a href={partnerUrl} className="underline underline-offset-2">на сайте партнёра</a>.
        </p>
      </div>
    </section>
  );
}
