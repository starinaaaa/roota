import { isOrnamentCategory } from "./ornaments";
import type { Product } from "@/types";
export const truffleBadge = "Совместно с центром помощи «Трюфель»";

export function unavailableLabel(product: Pick<Product, "category">) {
  return isOrnamentCategory(product.category?.name) ? "Распродали" : "Скоро в наличии";
}

export function productBadge(
  product: Pick<Product, "category" | "in_stock" | "stock_qty" | "product_kind" | "configurator" | "truffle_purchase_url">,
): string | null {
  if (product.truffle_purchase_url) return truffleBadge;
  if (product.configurator === "garden") return "Предзаказ · примерно 3 недели";
  if (isOrnamentCategory(product.category?.name) && (!product.in_stock || product.stock_qty === 0))
    return unavailableLabel(product);
  if (product.product_kind === "unique")
    return product.in_stock && product.stock_qty > 0
      ? "Единственный экземпляр"
      : "Нет в наличии";
  if (!product.in_stock) return unavailableLabel(product);
  if (product.stock_qty > 0 && product.stock_qty <= 3)
    return product.stock_qty === 1
      ? "Осталась 1 шт."
      : `Осталось ${product.stock_qty} шт.`;
  return null;
}
