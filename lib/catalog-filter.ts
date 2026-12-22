import type { Product } from "@/types";
import { orderTrufflePlates } from "./truffle-collection";

export type CatalogParams = {
  category?: string;
  stock?: string;
  q?: string;
  sort?: string;
  min?: string;
  max?: string;
};
export function filterCatalog(products: Product[], params: CatalogParams) {
  const q = (params.q ?? "").trim().slice(0, 150).toLocaleLowerCase("ru");
  const budget = (value?: string) =>
    value?.trim() && Number.isFinite(Number(value)) && Number(value) >= 0
      ? Number(value)
      : undefined;
  const min = budget(params.min),
    max = budget(params.max);
  const sorted = products
    .filter(
      (p) =>
        (!params.category ||
          params.category === "all" ||
          p.category?.slug === params.category) &&
        (params.stock !== "1" || (p.in_stock && p.stock_qty > 0)) &&
        (!q ||
          `${p.name} ${p.description} ${p.category?.name ?? ""}`
            .toLocaleLowerCase("ru")
            .includes(q)) &&
        (min === undefined || p.price >= min) &&
        (max === undefined || p.price <= max),
    )
    .sort((a, b) => {
      if (params.sort === "price_asc") return a.price - b.price;
      if (params.sort === "price_desc") return b.price - a.price;
      if (params.sort !== "newest") {
        const partnerOrder = Number(Boolean(a.truffle_purchase_url)) - Number(Boolean(b.truffle_purchase_url));
        if (partnerOrder) return partnerOrder;

      }
      return Date.parse(b.created_at) - Date.parse(a.created_at);
    });
  return orderTrufflePlates(sorted);
}
