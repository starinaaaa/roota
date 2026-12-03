import { emailWebhookKeys } from "@/lib/email/provider-config";
import { applyDeliveryEvents } from "@/lib/email/apply-delivery-events";
import { parseSignedEmailWebhook, deliveryState } from "@/lib/email/webhook";
export const runtime = "nodejs";
// Provider availability probe. GET never reads or changes customer data.
export async function GET() {
  return Response.json({ ok: true });
}
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > 1024 * 1024)
    return new Response(null, { status: 413 });
  const raw = await request.text();
  const events = emailWebhookKeys(process.env)
    .map((key) => parseSignedEmailWebhook(raw, key))
    .find((events) => events !== null);
  if (!events) return new Response(null, { status: 401 });
  return applyDeliveryEvents(
    events.map((event) => ({
      ...event,
      state: deliveryState(event.status ?? ""),
    })),
  );
}
