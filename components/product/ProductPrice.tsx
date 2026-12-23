import { formatPrice } from "@/lib/format-price";
import { hasNewYearDiscount } from "@/lib/new-year-sale";
import type { Product } from "@/types";

export default function ProductPrice({ product }: { product: Pick<Product, "slug" | "price"> }) {
  return (
    <>
      {hasNewYearDiscount(product) && (
        <>
          <span className="sr-only">Прежняя цена </span>
          <del className="mr-2 text-stone-600">{formatPrice(6000)}</del>
          <span className="sr-only">Цена по акции </span>
        </>
      )}
      {formatPrice(product.price)}
    </>
  );
}
