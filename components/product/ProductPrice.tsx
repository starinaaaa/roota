import { formatPrice } from "@/lib/format-price";
import { hasNewYearDiscount, newYearSavings } from "@/lib/new-year-sale";
import type { Product } from "@/types";

type PricedProduct = Pick<Product, "slug" | "price">;

export function SaleAmount({ amount, savings }: { amount: number; savings: number }) {
  if (!savings) return <>{formatPrice(amount)}</>;
  return (
    <span className="inline-flex max-w-full flex-wrap items-baseline gap-x-2 gap-y-1">
      <del className="whitespace-nowrap text-[0.85em] text-stone-600">
        <span className="sr-only">Прежняя цена </span>{formatPrice(amount + savings)}
      </del>
      <span className="whitespace-nowrap"><span className="sr-only">Цена по акции </span>{formatPrice(amount)}</span>
    </span>
  );
}

export function SaleDiscount({ savings }: { savings: number }) {
  if (!savings) return null;
  return <p className="flex flex-wrap justify-between gap-x-3 font-body text-ui text-[#792637]">
    <span>Новогодняя распродажа</span><span className="whitespace-nowrap">−{formatPrice(savings)}</span>
  </p>;
}

export function SaleBadge({ product }: { product: PricedProduct }) {
  if (!hasNewYearDiscount(product)) return null;
  return <span className="absolute bottom-4 left-4 bg-[#792637] px-3 py-1.5 font-body text-caption tracking-wide text-white">
    Новогодняя распродажа
  </span>;
}

export default function ProductPrice({ product, quantity = 1 }: { product: PricedProduct; quantity?: number }) {
  return <SaleAmount amount={product.price * quantity} savings={newYearSavings([{ product, quantity }])} />;
}
