"use client";
import { isOrnamentCategory, ornamentLabel, ornamentTitle } from "@/lib/ornaments";
import ActionStatus from "@/components/ui/ActionStatus";
import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { saveProduct, uploadImage } from "@/lib/actions/admin";
import { createCategory } from "@/lib/actions/categories";
import { categorySlug } from "@/lib/category-slug";
import { publicationLabels, type ProductInput } from "@/lib/validation";
import type { Category } from "@/types";
export type GalleryImage = {
  id: string;
  storage_path: string;
  public_url: string;
  bucket: "products" | "product-drafts";
  preview_url: string;
  alt_text: string | null;
  sort_order: number;
  is_primary: boolean;
};
type EditableProduct = ProductInput & {
  images: GalleryImage[];
  updated_at: string;
};
const empty: ProductInput = {
  name: "",
  slug: "",
  description: "",
  category_id: null,
  price: 0,
  stock_qty: 0,
  product_kind: "batch",
  material: null,
  dimensions: null,
  weight: null,
  capacity_ml: null,
  care: null,
  dishwasher_safe: null,
  microwave_safe: null,
  publication_status: "draft",
  preorder_enabled: false,
  lead_time_days: null,
  featured: false,
  seo_title: null,
  seo_description: null,
};
export default function ProductEditor({
  id: initialId,
  product,
  categories,
}: {
  id: string;
  product: EditableProduct | null;
  categories: Category[];
}) {
  // Keep uploaded draft images attached to the same new product when adding a category.
  const [id] = useState(initialId);
  const [addedCategories, setAddedCategories] = useState<Category[]>([]);
  const [showCategory, setShowCategory] = useState(false);
  const [categoryName, setCategoryName] = useState("");
  const [categoryAddress, setCategoryAddress] = useState("");
  const [categoryMessage, setCategoryMessage] = useState("");
  const [categoryPending, startCategory] = useTransition();
  const categoryOptions = [
    ...categories,
    ...addedCategories.filter(
      (c) => !categories.some((existing) => existing.id === c.id),
    ),
  ];
  const [data, setData] = useState<ProductInput>(
      product ? { ...empty, ...product } : empty,
    ),
    [images, setImages] = useState<GalleryImage[]>(product?.images ?? []),
    [message, setMessage] = useState(""),
    [pending, start] = useTransition(),
    router = useRouter(),
    dragIndex = useRef<number | null>(null);
  const ornament = isOrnamentCategory(categoryOptions.find(c => c.id === data.category_id)?.name);
  const set = <K extends keyof ProductInput>(key: K, value: ProductInput[K]) =>
    setData((v) => ({ ...v, [key]: value }));
  function addCategory() {
    startCategory(async () => {
      setCategoryMessage("");
      try {
        const result = await createCategory({
          name: categoryName,
          slug: categoryAddress,
        });
        if (result.error) {
          setCategoryMessage(result.error);
          return;
        }
        if (!result.category) return;
        setAddedCategories((previous) => [...previous, result.category]);
        set("category_id", result.category.id);
        setCategoryMessage(
          `Категория «${result.category.name}» добавлена и выбрана.`,
        );
        setCategoryName("");
        setCategoryAddress("");
        setShowCategory(false);
      } catch {
        setCategoryMessage(
          "Не удалось добавить категорию. Проверьте доступ и попробуйте ещё раз.",
        );
      }
    });
  }
  function move(from: number, to: number) {
    if (to < 0 || to >= images.length) return;
    setImages((prev) => {
      const next = [...prev];
      next.splice(to, 0, next.splice(from, 1)[0]);
      return next.map((i, n) => ({ ...i, sort_order: n }));
    });
  }
  function remove(index: number) {
    setImages((prev) => {
      const remaining = prev.filter((_, n) => n !== index);
      return remaining.map((i, n) => ({
        ...i,
        sort_order: n,
        is_primary: remaining.some((v) => v.is_primary)
          ? i.is_primary
          : n === 0,
      }));
    });
  }
  const text = (
    key:
      | "name"
      | "slug"
      | "material"
      | "dimensions"
      | "weight"
      | "seo_title"
      | "seo_description",
    label: string,
    max: number,
  ) => (
    <label key={key}>
      {label}
      <input
        className="admin-input"
        value={data[key] ?? ""}
        onChange={(e) => set(key, e.target.value)}
        maxLength={max}
      />
    </label>
  );
  return (
    <form
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        if (categoryPending) return;
        start(async () => {
          setMessage("");
          try {
            const result = await saveProduct(
              id,
              ornament ? {
                ...data,
                name: ornamentLabel(data.name),
                capacity_ml: null,
                dishwasher_safe: null,
                microwave_safe: null,
              } : data,
              images.map(({ preview_url, ...image }) => {
                void preview_url;
                return image;
              }),
              product?.updated_at ?? null,
            );
            setMessage(result.error ?? "Изделие сохранено");
            if (!result.error) {
              router.replace(`/admin/products/${id}`);
              router.refresh();
            }
          } catch {
            setMessage("Не удалось сохранить. Проверьте доступ.");
          }
        });
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl">
          {product ? "Редактирование изделия" : "Новое изделие"}
        </h2>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/products" className="admin-secondary">
            К списку товаров
          </Link>
          {product?.publication_status === "published" && (
            <Link
              href={`/product/${product.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="admin-secondary"
            >
              Открыть на сайте
            </Link>
          )}
        </div>
      </div>
      <section className="admin-card grid md:grid-cols-2 gap-5">
        {ornament ? (
          <div>
            {text("name", "Название *", 150)}
            <p className="text-sm text-stone-600 mt-1">
              {data.name.trim() ? ornamentTitle(data.name) : "Например, Вифлеемская звезда"}.
              После публикации игрушка появится в списке вариантов у всех игрушек категории.
            </p>
          </div>
        ) : text("name", "Название *", 150)}
        {text("slug", "Адрес страницы *", 120)}
        <label className="md:col-span-2">
          Описание
          <textarea
            className="admin-input"
            rows={6}
            value={data.description}
            onChange={(e) => set("description", e.target.value)}
            maxLength={5000}
          />
          <span className="text-sm text-stone-600">
            Переносы строк и абзацы сохраняются на странице изделия.
          </span>
        </label>
        <label>
          Цена, ₽
          <input
            className="admin-input"
            type="number"
            min={0}
            max={10000000}
            step={1}
            value={data.price}
            onChange={(e) => set("price", Number(e.target.value))}
          />
        </label>
        <div>
          <label>
            Категория
            <select
              className="admin-input"
              value={data.category_id ?? ""}
              onChange={(e) => set("category_id", e.target.value || null)}
            >
              <option value="">Выберите категорию</option>
              {categoryOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="mt-2 text-sm underline underline-offset-4"
            aria-expanded={showCategory}
            aria-controls="new-category-fields"
            onClick={() => {
              setShowCategory((value) => !value);
              setCategoryMessage("");
            }}
            disabled={categoryPending || pending}
          >
            {showCategory
              ? "Закрыть добавление категории"
              : "+ Добавить категорию"}
          </button>
          {showCategory && (
            <fieldset
              id="new-category-fields"
              className="mt-3 space-y-3 rounded border border-stone-200 p-3"
              disabled={categoryPending || pending}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  event.target instanceof HTMLInputElement
                ) {
                  event.preventDefault();
                  addCategory();
                }
              }}
            >
              <legend className="px-1 text-sm">Новая категория</legend>
              <label className="block">
                Название категории
                <input
                  className="admin-input"
                  value={categoryName}
                  maxLength={100}
                  placeholder="Например, Вазы"
                  onChange={(event) => {
                    const name = event.target.value;
                    setCategoryName(name);
                    if (categoryAddress === categorySlug(categoryName))
                      setCategoryAddress(categorySlug(name));
                  }}
                />
              </label>
              <label className="block">
                Адрес категории
                <input
                  className="admin-input"
                  value={categoryAddress}
                  maxLength={120}
                  placeholder="Например, vazy"
                  onChange={(event) => setCategoryAddress(event.target.value)}
                />
                <span className="text-sm text-stone-600">
                  Заполняется автоматически. Можно изменить латинскими буквами.
                </span>
              </label>
              <button
                type="button"
                className="admin-secondary"
                onClick={addCategory}
                disabled={categoryPending || pending}
              >
                {categoryPending ? "Добавляю…" : "Создать и выбрать категорию"}
              </button>
            </fieldset>
          )}
          {(categoryMessage || categoryPending) && (
            <ActionStatus message={categoryMessage} pending={categoryPending} />
          )}
        </div>
        {text("material", "Материал", 300)}
        {text("dimensions", "Размеры", 300)}
        {text("weight", "Вес", 100)}
        {!ornament && <label className="admin-label">
          Объём, мл (для чашек и стаканов)
          <input
            type="number"
            min="1"
            max="10000"
            step="1"
            className="admin-input"
            value={data.capacity_ml ?? ""}
            onChange={(event) =>
              setData({
                ...data,
                capacity_ml:
                  event.target.value === "" ? null : Number(event.target.value),
              })
            }
          />
        </label>}
        <label className="admin-label">
          Тип изделия
          <select
            className="admin-input"
            value={data.product_kind}
            onChange={(e) =>
              set("product_kind", e.target.value as "batch" | "unique")
            }
          >
            <option value="batch">Партия</option>
            <option value="unique">Единственный экземпляр</option>
          </select>
          <span className="text-sm text-stone-600">
            Для единственного экземпляра — остаток 0 или 1, без предзаказа.
          </span>
        </label>
        <label>
          Доступный остаток
          <input
            className="admin-input"
            type="number"
            min={0}
            max={data.product_kind === "unique" ? 1 : undefined}
            step={1}
            value={data.stock_qty}
            onChange={(e) => set("stock_qty", Number(e.target.value))}
          />
          <span className="text-sm text-stone-600">
            Резервы уже вычтены из этого количества.
          </span>
        </label>
        {!ornament && <label className="md:col-span-2">
          Уход за изделием
          <textarea
            className="admin-input"
            value={data.care ?? ""}
            onChange={(e) => set("care", e.target.value)}
            rows={4}
            maxLength={2000}
          />
        </label>}
        {!ornament && (["dishwasher_safe", "microwave_safe"] as const).map((key) => (
          <label key={key}>
            {key === "dishwasher_safe"
              ? "Посудомоечная машина"
              : "Микроволновая печь"}
            <select
              className="admin-input"
              value={data[key] === null ? "" : String(data[key])}
              onChange={(e) =>
                set(
                  key,
                  e.target.value === "" ? null : e.target.value === "true",
                )
              }
            >
              <option value="">Не указано</option>
              <option value="true">Можно</option>
              <option value="false">Нельзя</option>
            </select>
          </label>
        ))}
      </section>
      <section className="admin-card space-y-5">
        <h3 className="text-lg">Фотографии</h3>
        <p className="text-sm text-stone-600">
          JPEG, PNG, WebP до 10 МБ. Перетаскивайте фотографии или используйте
          стрелки. Снятые с изделия файлы сохраняются для восстановления.
        </p>
        <label className="admin-secondary cursor-pointer">
          Загрузить фото
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="sr-only"
            disabled={pending}
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              e.target.value = "";
              start(async () => {
                setMessage("");
                for (const file of files) {
                  const form = new FormData();
                  form.set("productId", id);
                  form.set("file", file);
                  try {
                    const result = await uploadImage(form);
                    if (result.error) {
                      setMessage(result.error);
                      break;
                    }
                    if (result.image)
                      setImages((prev) => [
                        ...prev,
                        {
                          ...result.image,
                          sort_order: prev.length,
                          is_primary: prev.length === 0,
                        },
                      ]);
                  } catch {
                    setMessage("Не удалось загрузить фото");
                    break;
                  }
                }
              });
            }}
          />
        </label>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {images.map((image, n) => (
            <div
              key={image.id}
              className="border border-stone-200 rounded-md p-3 space-y-3"
              draggable
              onDragStart={() => {
                dragIndex.current = n;
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (dragIndex.current !== null) move(dragIndex.current, n);
                dragIndex.current = null;
              }}
            >
              <Image
                src={image.preview_url || image.public_url}
                alt={image.alt_text || data.name || "Изделие"}
                width={320}
                height={240}
                className="w-full h-40 object-contain"
                unoptimized
              />
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="primary-image"
                  checked={image.is_primary}
                  onChange={() =>
                    setImages((prev) =>
                      prev.map((i) => ({
                        ...i,
                        is_primary: i.id === image.id,
                      })),
                    )
                  }
                />
                Главное фото
              </label>
              <input
                aria-label={`Описание фото ${n + 1}`}
                placeholder="Описание фото"
                className="admin-input"
                value={image.alt_text ?? ""}
                maxLength={300}
                onChange={(e) =>
                  setImages((prev) =>
                    prev.map((i) =>
                      i.id === image.id
                        ? { ...i, alt_text: e.target.value }
                        : i,
                    ),
                  )
                }
              />
              <div className="flex flex-wrap gap-2">
                <button
                  className="admin-secondary"
                  type="button"
                  onClick={() => move(n, n - 1)}
                  disabled={n === 0}
                  aria-label={`Переместить фото ${n + 1} раньше`}
                >
                  ←
                </button>
                <button
                  className="admin-secondary"
                  type="button"
                  onClick={() => move(n, n + 1)}
                  disabled={n === images.length - 1}
                  aria-label={`Переместить фото ${n + 1} позже`}
                >
                  →
                </button>
                <button
                  className="admin-secondary"
                  type="button"
                  onClick={() => remove(n)}
                >
                  Убрать
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="admin-card grid md:grid-cols-2 gap-5">
        <h3 className="md:col-span-2 text-lg">Публикация и предзаказ</h3>
        <label>
          Состояние
          <select
            className="admin-input"
            value={data.publication_status}
            onChange={(e) =>
              set(
                "publication_status",
                e.target.value as ProductInput["publication_status"],
              )
            }
          >
            {Object.entries(publicationLabels).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={data.featured}
            onChange={(e) => set("featured", e.target.checked)}
          />
          Показать на главной
        </label>
        <label className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={data.preorder_enabled}
            onChange={(e) => set("preorder_enabled", e.target.checked)}
          />
          Разрешить предзаказ
        </label>
        <label>
          Изготовление, дней
          <input
            className="admin-input"
            type="number"
            min={1}
            max={365}
            value={data.lead_time_days ?? ""}
            onChange={(e) =>
              set(
                "lead_time_days",
                e.target.value ? Number(e.target.value) : null,
              )
            }
            disabled={!data.preorder_enabled}
          />
        </label>
        <p className="md:col-span-2 text-sm text-stone-600">
          При нулевом остатке обычная покупка закрыта. Архив сохраняет историю
          заказов. Старый адрес опубликованного изделия будет перенаправлять на
          новый.
        </p>
      </section>
      <section className="admin-card grid md:grid-cols-2 gap-5">
        <h3 className="md:col-span-2 text-lg">Поиск и ссылки</h3>
        {text("seo_title", "Заголовок для поиска", 100)}
        {text("seo_description", "Описание для поиска", 300)}
        <p className="md:col-span-2 text-sm text-stone-600">
          Оставьте пустым, чтобы использовать название и описание изделия.
        </p>
      </section>
      <div className="flex flex-wrap gap-4 items-center">
        <button className="admin-button" disabled={pending || categoryPending}>
          {pending ? "Сохраняю…" : "Сохранить изделие"}
        </button>
        <ActionStatus message={message} pending={pending} />
      </div>
    </form>
  );
}
