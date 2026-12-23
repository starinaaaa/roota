const salePlates = new Set(["nevidimka", "potseluy", "kolybelny", "solnyshko"]);

export function hasNewYearDiscount(product: { slug: string; price: number }) {
  return product.price === 5000 && salePlates.has(product.slug);
}
