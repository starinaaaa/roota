import { applyDeliveryEvents } from "@/lib/email/apply-delivery-events";
import {
  postboxDeliveryEvent,
  verifyPostboxEventSignature,
} from "@/lib/email/postbox-events";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const maxBytes = 1024 * 1024;
  if (Number(request.headers.get("content-length")) > maxBytes)
    return new Response(null, { status: 413 });
  const raw = await request.text();
  if (Buffer.byteLength(raw) > maxBytes)
    return new Response(null, { status: 413 });
  if (
    !verifyPostboxEventSignature(
      raw,
      request.headers.get("x-roota-signature"),
      process.env.POSTBOX_WEBHOOK_SECRET ?? "",
    )
  )
    return new Response(null, { status: 401 });

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!Array.isArray(payload) || payload.length > 100)
    return new Response(null, { status: 400 });
  return applyDeliveryEvents(
    payload.map(postboxDeliveryEvent).filter((event) => event !== null),
  );
}
