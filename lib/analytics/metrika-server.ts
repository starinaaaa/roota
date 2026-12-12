import "server-only";
import {
  associateMetrikaPaymentSql,
  claimMetrikaPaymentsSql,
} from "./metrika-queries";
import { cookies } from "next/headers";
import { getAdmin } from "@/lib/auth";
import { getPool } from "@/lib/db/pool";
import { paidMetrikaPayload } from "./metrika-payload";
import { excludeAnalyticsSession } from "./exclusion";
import type { PaymentRow } from "@/lib/payments/model";

export async function metrikaEligible() {
  if (process.env.ROOTA_REVIEW_HOST || process.env.APP_ENV === "migration")
    return false;
  const jar = await cookies();
  const session = jar.get("cart_session")?.value;
  if (jar.get("analytics_excluded")) return false;
  // Treat any admin-auth session cookie as excluded even during an auth outage.
  if (
    jar
      .getAll()
      .some((cookie) =>
        /^(?:__Secure-)?better-auth\.session_token$/.test(cookie.name),
      ) ||
    (await getAdmin())
  ) {
    if (session) await excludeAnalyticsSession(session);
    return false;
  }
  // Public views do not require a shopping-cart cookie; payment association still does.
  if (!session) return true;
  const { rows } = await getPool().query(
    "select 1 from public.analytics_excluded_sessions where id=md5($1)",
    [session],
  );
  return rows.length === 0;
}
export async function associateMetrikaPayment(
  paymentId: string,
  clientId: unknown,
) {
  if (typeof clientId !== "string" || !/^\d{1,32}$/.test(clientId)) return;
  const jar = await cookies();
  if (
    jar.get("roota-metrika-consent")?.value !== "yes" ||
    !(await metrikaEligible())
  )
    return;
  await getPool().query(associateMetrikaPaymentSql, [
    paymentId,
    clientId,
    jar.get("cart_session")?.value,
  ]);
}
export async function sendMetrikaPurchases() {
  const secret = process.env.YANDEX_METRIKA_MEASUREMENT_TOKEN;
  if (
    !secret ||
    process.env.ROOTA_REVIEW_HOST ||
    process.env.APP_ENV === "migration"
  )
    return;
  const db = getPool();
  // Atomic lease lets callback and worker run concurrently. Unsent parts survive restarts.
  const { rows } = await db.query(claimMetrikaPaymentsSql);
  for (const record of rows) {
    try {
      const { rows: payments } = await db.query(
        "select p.*,o.status='cancelled' as requires_review from public.payments p join public.orders o on o.id=p.order_id where p.id=$1",
        [record.payment_id],
      );
      const payload = paidMetrikaPayload(
        payments[0] as PaymentRow,
        record.client_id,
        record.method,
      );
      if (!payload) continue;
      for (const part of ["goal", "purchase"] as const) {
        if (record[`${part}_sent_at`]) continue;
        // Recheck revocation after claiming and before each external send.
        const valid = await db.query(
          "select 1 from public.metrika_payments where payment_id=$1",
          [record.payment_id],
        );
        if (!valid.rowCount) break;
        payload[part].set("ms", secret);
        const response = await fetch("https://mc.yandex.ru/collect", {
          method: "POST",
          body: payload[part],
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) throw new Error("METRIKA_REJECTED");
        await db.query(
          `update public.metrika_payments set ${part}_sent_at=now() where payment_id=$1`,
          [record.payment_id],
        );
      }
    } catch {
      console.warn("metrika_purchase_delivery_pending");
    }
  }
  await db.query(
    "delete from public.metrika_payments where consent_at<now()-interval '90 days'",
  );
}
