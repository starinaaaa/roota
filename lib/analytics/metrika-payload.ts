import type { PaymentRow } from "@/lib/payments/model";
export const metrikaCounter = "115021482";
export function paidMetrikaPayload(
  payment: PaymentRow,
  clientId: string,
  method: string,
) {
  if (
    payment.mode !== "live" ||
    payment.status !== "paid" ||
    payment.requires_review ||
    !payment.order_id ||
    !/^\d{1,32}$/.test(clientId)
  )
    return null;
  const goal = new URLSearchParams({
    tid: metrikaCounter,
    cid: clientId,
    t: "event",
    dl: "https://roota.moscow/checkout",
    ea: "purchase_paid",
    cu: "RUB",
    ev: payment.amount,
    params: JSON.stringify({ delivery_method: method }),
  });
  const purchase = new URLSearchParams(goal);
  purchase.delete("ea");
  purchase.delete("ev");
  purchase.set("pa", "purchase");
  purchase.set("ti", String(payment.inv_id));
  purchase.set("tr", payment.amount);
  payment.items
    .filter((item) => item.kind === "goods")
    .forEach((item, index) => {
      const prefix = `pr${index + 1}`;
      // Receipt names are public product names; no email, contact or address.
      purchase.set(prefix + "id", item.name);
      purchase.set(prefix + "nm", item.name);
      purchase.set(prefix + "pr", (item.sum / item.quantity).toFixed(2));
      purchase.set(prefix + "qt", String(item.quantity));
      purchase.set(prefix + "br", "Roota");
    });
  return { goal, purchase };
}
