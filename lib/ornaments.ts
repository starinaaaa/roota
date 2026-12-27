import type { Product } from "@/types";

export const ornamentCategory = "Елочные игрушки";

export function isOrnamentCategory(name?: string) {
  return /^[её]лочн(?:ая игрушка|ые игрушки)$/iu.test(name?.trim() ?? "");
}

export function ornamentLabel(name: string) {
  const label = name
    .trim()
    .replace(/^[её]лочная игрушка\s+/iu, "")
    .replace(/^[«"'“‘](.+)[»"'”’]$/u, "$1")
    .trim();
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function ornamentTitle(name: string) {
  return `Елочная игрушка «${ornamentLabel(name)}»`;
}

export function ornamentOptions(product: Product, catalog: Product[]) {
  if (!isOrnamentCategory(product.category?.name)) return [];
  return catalog
    .filter((item) => item.category_id === product.category_id)
    .map(({ slug, name, primary_image_url, in_stock, stock_qty }) => ({
      slug,
      label: ornamentLabel(name),
      image: primary_image_url,
      soldOut: !in_stock || stock_qty === 0,
    }));
}
