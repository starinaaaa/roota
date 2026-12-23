const salePlates = new Set(["nevidimka", "potseluy", "kolybelny", "solnyshko"]);

export function hasNewYearDiscount(product: { slug: string; price: number }) {
  return product.price === 5000 && salePlates.has(product.slug);
}

export function newYearSavings(items: ReadonlyArray<{ product: { slug: string; price: number }; quantity: number }>) {
  return items.reduce((sum, { product, quantity }) =>
    sum + (hasNewYearDiscount(product) ? (6000 - product.price) * quantity : 0), 0);
}
