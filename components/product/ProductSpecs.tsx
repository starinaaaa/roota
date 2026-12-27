import { isOrnamentCategory } from "@/lib/ornaments";
import { bindPrepositions } from "@/lib/typography";
import type { Product } from "@/types";

export default function ProductSpecs({ product }: { product: Product }) {
  const ornament = isOrnamentCategory(product.category?.name);
  const rows: { label: string; value: string }[] = [];

  if (product.material != null && product.material !== "")
    rows.push({ label: "Материал", value: product.material });
  if (product.dimensions != null && product.dimensions !== "")
    rows.push({ label: "Размер", value: product.dimensions });
  if (!ornament && product.capacity_ml != null)
    rows.push({ label: "Объём", value: `${product.capacity_ml} мл` });
  if (product.weight != null && product.weight !== "")
    rows.push({ label: "Вес", value: product.weight });
  if (!ornament && product.dishwasher_safe != null)
    rows.push({
      label: "Посудомоечная машина",
      value: product.dishwasher_safe ? "Можно" : "Нельзя",
    });
  if (!ornament && product.microwave_safe != null)
    rows.push({
      label: "Микроволновая печь",
      value: product.microwave_safe ? "Можно" : "Нельзя",
    });

  if (rows.length === 0) return null;

  return (
    <div>
      <dl className="divide-y divide-stone-200">
        {rows.map(({ label, value }) => (
          <div
            key={label}
            className="grid grid-cols-1 min-[480px]:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-x-6 gap-y-2 py-4"
          >
            <dt className="font-body text-ui uppercase tracking-[0.08em] text-stone-600 [overflow-wrap:anywhere]">
              {bindPrepositions(label)}
            </dt>
            <dd className="font-body text-ui text-stone-700 whitespace-pre-wrap [overflow-wrap:anywhere] min-[480px]:text-right">
              {bindPrepositions(value)}
            </dd>
          </div>
        ))}
      </dl>
      <p className="font-body text-caption text-stone-600 italic mt-4">
        Каждое изделие немного отличается — это часть ручной работы
      </p>
      <p className="font-body text-caption text-stone-600 italic mt-2">
        {bindPrepositions(
          "Из-за особенностей цветопередачи вашего экрана оттенок изделия на фото может немного отличаться от реального.",
        )}
      </p>
    </div>
  );
}
