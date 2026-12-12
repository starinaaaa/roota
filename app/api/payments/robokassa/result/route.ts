import { sendMetrikaPurchases } from "@/lib/analytics/metrika-server";
import { after, NextRequest } from "next/server";
import { createServerClient } from "@/lib/db";
import { processEmailQueue } from "@/lib/email/queue";
import { sendOrderNotification } from "@/lib/notifications";
import {
  callbackFields,
  verifyPaymentNotification,
  type PaymentRow,
} from "@/lib/payments/model";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const reply = (text: string, status: number) =>
  new Response(text, {
    status,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });

export async function GET(request: NextRequest) {
  let fields: Record<string, string>;
  try {
    fields = callbackFields(request.nextUrl.search.slice(1));
  } catch {
    console.warn("robokassa_result_invalid_parameters", { method: "GET" });
    return reply("invalid notification", 400);
  }
  return processNotification(fields);
}

export async function POST(request: NextRequest) {
  if (
    !request.headers
      .get("content-type")
      ?.startsWith("application/x-www-form-urlencoded")
  )
    return reply("invalid notification", 400);
  let fields: Record<string, string>;
  try {
    const reader = request.body?.getReader();
    if (!reader) throw new Error("EMPTY_BODY");
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 16384) {
        await reader.cancel();
        throw new Error("BODY_TOO_LARGE");
      }
      chunks.push(value);
    }
    fields = callbackFields(Buffer.concat(chunks).toString("utf8"));
  } catch {
    console.warn("robokassa_result_invalid_parameters", { method: "POST" });
    return reply("invalid notification", 400);
  }
  return processNotification(fields);
}

async function processNotification(fields: Record<string, string>) {
  if (fields.Shp_source === "market") {
    try {
      const { confirmMarketNotification } = await import("@/lib/market/server");
      if (!await confirmMarketNotification(fields)) return reply("invalid notification", 400);
      return reply(`OK${fields.InvId}`, 200);
    } catch (error) {
      const name = error instanceof Error ? error.name : "";
      if (/Signature|Validation/.test(name) || (error instanceof Error && /MISMATCH|NOT_STARTED/.test(error.message)))
        return reply("invalid notification", 400);
      console.error("market_result_confirmation_failed");
      return reply("retry later", 503);
    }
  }
  const db = createServerClient();
  const { data, error } = await db
    .from("payments")
    .select("*")
    .eq("inv_id", fields.InvId)
    .maybeSingle();
  if (error) {
    console.error("robokassa_result_payment_lookup_failed", {
      invoice: fields.InvId,
      code: error.code,
    });
    return reply("retry later", 503);
  }
  if (!data) {
    console.warn("robokassa_result_unknown_invoice", { invoice: fields.InvId });
    return reply("invalid notification", 400);
  }
  try {
    verifyPaymentNotification(data as PaymentRow, fields);
  } catch {
    console.warn("robokassa_result_verification_failed", {
      invoice: fields.InvId,
      mode: data.mode,
    });
    return reply("invalid notification", 400);
  }
  const { error: saveError } = await db.rpc("confirm_robokassa", {
    p_payment: data.id,
    p_inv_id: fields.InvId,
    p_amount: String(data.amount),
    p_mode: data.mode,
  });
  if (saveError) {
    console.error("robokassa_result_confirmation_failed", {
      invoice: fields.InvId,
      code: saveError.code,
    });
    return reply("retry later", 503);
  }
  console.info("robokassa_result_confirmed", {
    invoice: fields.InvId,
    mode: data.mode,
  });
  if (data.mode === "live" && data.order_id) {
    after(async () => {
      try { await sendMetrikaPurchases(); }
      catch { console.warn("metrika_purchase_delivery_pending"); }
    });
    after(async () => {
      try {
        await processEmailQueue();
      } catch {
        console.error("customer_email_queue_failed");
      }
      try {
        const { data: order } = await db
          .from("orders")
          .select("status")
          .eq("id", data.order_id)
          .maybeSingle();
        if (order) await sendOrderNotification(data.order_id, "paid");
      } catch {
        /* The committed payment must not depend on notification delivery. */
      }
    });
  }
  return reply(`OK${fields.InvId}`, 200);
}
