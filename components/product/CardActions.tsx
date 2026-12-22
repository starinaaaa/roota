"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence } from "framer-motion";
import { useCart } from "@/hooks/useCart";
import StockLimitModal from "./StockLimitModal";

type Props = {
  partnerUrl?: string | null;
  productId: string;
  productSlug: string;
  productName: string;
  inStock: boolean;
  stockQty: number | null;
  preorderEnabled?: boolean;
  leadTimeDays?: number | null;
  configurator?: "garden" | null;
};

export default function CardActions({
  partnerUrl,
  productId,
  productSlug,
  productName,
  inStock,
  stockQty,
  preorderEnabled = false,
  leadTimeDays = null,
  configurator,
}: Props) {
  const [modal, setModal] = useState(false);
  const [modalTab, setModalTab] = useState<"waitlist" | "preorder">("waitlist");
  const { items, addItem, updateQuantity, isPending, isAdding } = useCart();

  const cartItem = items.find((i) => i.product_id === productId);
  const cartQty = cartItem?.quantity ?? 0;
  const atLimit = stockQty != null && cartQty >= stockQty;

  function stop(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
  }

  function handleAdd(e: React.MouseEvent) {
    stop(e);
    if (!isPending) addItem(productId, 1);
  }
  function handleDecrement(e: React.MouseEvent) {
    stop(e);
    if (!isPending) updateQuantity(productId, cartQty - 1);
  }
  function handleIncrement(e: React.MouseEvent) {
    stop(e);
    if (!isPending && !atLimit) updateQuantity(productId, cartQty + 1);
  }
  function handleModal(e: React.MouseEvent) {
    stop(e);
    setModalTab("waitlist");
    setModal(true);
  }

  // Shared base for both buttons so heights are always identical
  const btnBase =
    "store-control min-w-0 min-h-[44px] box-border flex items-center justify-center font-body text-ui leading-snug tracking-[0.08em] uppercase px-3 py-2 text-center transition-colors duration-200";

  if (partnerUrl) return (
    <div className="product-card-actions partner-card-actions mt-3">
      <a href={partnerUrl} className={`${btnBase} bg-stone-900 text-stone-50 hover:bg-stone-700`}>Купить у партнёра</a>
      <Link href={`/product/${productSlug}`} className={`${btnBase} border border-stone-300 text-stone-900 hover:border-stone-900`}>Подробнее</Link>
    </div>
  );

  if (configurator === "garden") return <Link href={`/product/${productSlug}#garden-builder`} className={`${btnBase} mt-3 bg-stone-900 text-white hover:bg-stone-700`}>Собрать свой сад</Link>;

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className="product-card-actions mt-3"
    >
      {inStock && Boolean(stockQty && stockQty > 0) ? (
        <>
          {/* ── В корзину / inline counter ── */}
          {cartQty > 0 ? (
            <div className="store-control overflow-hidden flex items-stretch min-w-0 min-h-[44px] border border-stone-200">
              <button
                onClick={handleDecrement}
                disabled={isPending}
                className="px-3 py-2 font-body text-ui text-stone-600 hover:text-stone-900 hover:bg-stone-50 transition-colors duration-150"
                aria-label="Уменьшить"
              >
                −
              </button>
              <span className="flex-1 flex items-center justify-center font-body text-caption tracking-[0.1em] text-stone-700 border-x border-stone-200 tabular-nums">
                {cartQty}
              </span>
              <button
                onClick={handleIncrement}
                disabled={isPending || atLimit}
                className={[
                  "px-3 py-2 font-body text-ui transition-colors duration-150",
                  atLimit
                    ? "text-stone-200 cursor-not-allowed"
                    : "text-stone-600 hover:text-stone-900 hover:bg-stone-50",
                ].join(" ")}
                aria-label="Увеличить"
              >
                +
              </button>
            </div>
          ) : (
            <button
              onClick={handleAdd}
              disabled={isPending}
              aria-busy={isPending}
              className={`${btnBase} bg-stone-900 text-stone-50 hover:bg-stone-700`}
            >
              {isPending ? (isAdding ? "Добавляю…" : "Удаляю…") : "В корзину"}
            </button>
          )}

          {/* ── Подробнее ── */}
          <Link
            href={`/product/${productSlug}`}
            onClick={(e) => e.stopPropagation()}
            className={`${btnBase} border border-stone-300 text-stone-900 hover:border-stone-900`}
          >
            Подробнее
          </Link>
        </>
      ) : (
        <>
          <button
            onClick={handleModal}
            className={`${btnBase} border border-stone-300 text-stone-600 hover:border-stone-500`}
          >
            Уведомить
          </button>
          {preorderEnabled && leadTimeDays && (
            <button
              onClick={(e) => {
                stop(e);
                setModalTab("preorder");
                setModal(true);
              }}
              className={`${btnBase} border border-stone-300 text-stone-600 hover:border-stone-500`}
            >
              Предзаказ
            </button>
          )}
        </>
      )}

      <AnimatePresence>
        {modal && (
          <StockLimitModal
            productId={productId}
            productName={productName}
            availableQty={0}
            initialTab={modalTab}
            preorderEnabled={preorderEnabled}
            leadTimeDays={leadTimeDays}
            onClose={() => setModal(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
