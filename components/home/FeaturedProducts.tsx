"use client";
import { productTitle } from "@/lib/product-title";

import { productBadge } from "@/lib/product-badge";
import { bindPrepositions } from "@/lib/typography";
import { useRef, useState } from "react";
import Link from "next/link";
import Image from "@/components/ui/StoreImage";
import { motion, useInView } from "framer-motion";
import { ArrowRight } from "lucide-react";
import ProductPrice, { SaleBadge } from "@/components/product/ProductPrice";
import CardActions from "@/components/product/CardActions";
import type { Product } from "@/types";

interface FeaturedProductsProps {
  products: Pick<
    Product,
    | "category"
    | "id"
    | "name"
    | "slug"
    | "price"
    | "primary_image_url"
    | "truffle_purchase_url"
    | "in_stock"
    | "stock_qty"
    | "product_kind"
    | "preorder_enabled"
    | "lead_time_days"
    | "configurator"
  >[];
}

export default function FeaturedProducts({ products }: FeaturedProductsProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const inView = useInView(sectionRef, { once: true, margin: "160px" });

  return (
    <section ref={sectionRef} className="px-6 pb-16 pt-8 md:px-12 md:pb-20 md:pt-10 lg:px-16">
      <div className="max-w-[1440px] mx-auto">
        {/* Шапка секции */}
        <div className="flex items-end justify-between mb-6 md:mb-8">
          <motion.h2
            initial={false}
            animate={inView ? { opacity: 1, y: 0 } : {}}
            transition={{ duration: 0.3, ease: "easeOut" }}
            className="font-display font-normal text-section text-stone-900"
          >
            Избранное
          </motion.h2>

          <motion.div
            initial={false}
            animate={inView ? { opacity: 1 } : {}}
            transition={{ duration: 0.3, delay: 0.2 }}
          >
            <Link
              href="/catalog"
              className="group hidden md:flex items-center gap-2 font-body text-ui tracking-[0.08em] uppercase text-stone-600 hover:text-stone-900 transition-colors duration-300"
            >
              Весь каталог
              <motion.span
                whileHover={{ x: 3 }}
                transition={{ type: "spring", stiffness: 400, damping: 20 }}
              >
                <ArrowRight size={13} strokeWidth={1.5} />
              </motion.span>
            </Link>
          </motion.div>
        </div>

        {/* Сетка товаров */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {products.map((product, i) => (
            <ProductCardFeatured
              key={product.id}
              product={product}
              index={i}
              inView={inView}
            />
          ))}
        </div>

        {/* Кнопка «Весь каталог» на мобильном */}
        <motion.div
          initial={false}
          animate={inView ? { opacity: 1 } : {}}
          transition={{ duration: 0.3 }}
          className="mt-10 flex md:hidden justify-center"
        >
          <Link
            href="/catalog"
            className="
              font-body text-ui tracking-[0.08em] uppercase
              border border-stone-300 text-stone-700
              px-8 py-3.5
              hover:bg-stone-900 hover:text-stone-50 hover:border-stone-900
              transition-all duration-300
            "
          >
            Весь каталог
          </Link>
        </motion.div>
      </div>
    </section>
  );
}

/* ── Карточка товара ── */
function ProductCardFeatured({
  product,
  index,
  inView,
}: {
  product: Pick<
    Product,
    | "category"
    | "id"
    | "name"
    | "slug"
    | "price"
    | "primary_image_url"
    | "truffle_purchase_url"
    | "in_stock"
    | "stock_qty"
    | "product_kind"
    | "preorder_enabled"
    | "lead_time_days"
    | "configurator"
  >;
  index: number;
  inView: boolean;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const imgSrc = product.primary_image_url ?? null;
  const hasImage = Boolean(imgSrc) && !imageFailed;

  return (
    <motion.div
      className="h-full min-w-0 flex flex-col"
      initial={false}
      animate={inView ? { opacity: 1, y: 0 } : {}}
      transition={{
        duration: 0.3,
        delay: index * 0.03,
        ease: [0.16, 1, 0.3, 1],
      }}
    >
      {/* Link wraps only image + info — CardActions sits outside to avoid nested <a> */}
      <Link
        href={`/product/${product.slug}`}
        className="group flex min-w-0 flex-col flex-1"
      >
        {/* Изображение */}
        <div className="relative aspect-square overflow-hidden store-media bg-stone-100 mb-4">
          {hasImage ? (
            <Image
              src={imgSrc!}
              alt={product.name}
              fill
              sizes="(min-width: 1568px) 342px, (min-width: 1024px) calc((100vw - 200px) / 4), (min-width: 768px) calc((100vw - 120px) / 2), (min-width: 640px) calc((100vw - 72px) / 2), calc(100vw - 48px)"
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
              onError={() => setImageFailed(true)}
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-stone-100 to-stone-200 flex items-end p-4">
              <span className="font-body text-caption text-stone-600 tracking-widest uppercase">
                Фото скоро
              </span>
            </div>
          )}

          {/* Статус: нет в наличии / мало на складе */}
          <SaleBadge product={product} />
          {productBadge(product) && (
            <div className="absolute top-4 left-4">
              <span className="font-body text-caption tracking-[0.08em] uppercase inline-block bg-stone-50/90 text-stone-600 px-2.5 py-1.5">
                {bindPrepositions(productBadge(product)!)}
              </span>
            </div>
          )}

          {/* Оверлей при hover */}
          <div
            className="
            absolute inset-0 bg-stone-900/0
            group-hover:bg-stone-900/8
            transition-colors duration-500
          "
          />
        </div>

        {/* Инфо */}
        <div className="flex flex-1 flex-col gap-1.5">
          <p className="font-display text-copy [overflow-wrap:anywhere] text-stone-800 group-hover:text-stone-600 transition-colors duration-300">
            {bindPrepositions(productTitle(product.name, product.category))}
          </p>
          <p className="mt-auto font-normal font-body text-ui text-stone-900">
            {product.configurator === "garden" ? "Поштучно от 250 ₽ · Свой набор" : <ProductPrice product={product} />}
          </p>
        </div>
      </Link>

      {/* Кнопки действий — вне Link, чтобы не было вложенных <a> */}
      <CardActions
        configurator={product.configurator}
        partnerUrl={product.truffle_purchase_url}
        productId={product.id}
        productSlug={product.slug}
        productName={product.name}
        inStock={product.in_stock}
        stockQty={product.stock_qty ?? null}
        preorderEnabled={product.preorder_enabled}
        leadTimeDays={product.lead_time_days}
      />
    </motion.div>
  );
}
