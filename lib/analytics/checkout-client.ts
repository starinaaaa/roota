"use client";
import { checkoutGoal } from "./metrika";
import type { CheckoutProgressInput } from "./checkout-progress";

// Preserve event order, including selection followed immediately by its price.
let queue: Promise<unknown> = Promise.resolve();
export function trackCheckoutProgress(event: CheckoutProgressInput) {
  if (event.stage === "checkout_opened" || (event.method === "ozon_point" && ["point_selected", "delivery_quote_seen"].includes(event.stage)))
    checkoutGoal(event.stage, event.method);
  else if (event.stage === "delivery_started" && event.method === "yandex_courier")
    checkoutGoal("courier_selected", event.method);
  queue = queue
    .catch(() => {})
    .then(() =>
      fetch("/api/analytics/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(event),
        keepalive: true,
        signal: AbortSignal.timeout(4000),
      }),
    )
    .catch(() => {});
}
