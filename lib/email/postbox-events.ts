import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import type { DeliveryEvent } from "./apply-delivery-events";

const eventSchema = z.object({
  eventType: z.string(),
  mail: z.object({
    messageId: z.string().min(1),
    commonHeaders: z.object({ to: z.array(z.string()) }),
    tags: z.record(z.string(), z.array(z.string())).optional(),
  }),
  bounce: z.object({ bounceType: z.string() }).optional(),
  subscription: z.object({ contactList: z.string() }).optional(),
});

export function verifyPostboxEventSignature(
  raw: string,
  signature: string | null,
  secret: string,
) {
  if (!secret || !signature || !/^[a-f0-9]{64}$/.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(raw).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}

export function postboxDeliveryEvent(input: unknown): DeliveryEvent | null {
  const parsed = eventSchema.safeParse(input);
  if (!parsed.success) return null;
  const { eventType, mail, bounce, subscription } = parsed.data;
  const address = mail.commonHeaders.to[0]?.trim();
  if (mail.commonHeaders.to.length !== 1 || !address) return null;
  const email = address.match(/<([^<>]+)>$/)?.[1] ?? address;
  const messageId = mail.tags?.message_id?.[0];
  const studioId = mail.tags?.studio_notification_id?.[0];
  if (!messageId && !studioId) return null;
  const states: Record<string, string | null> = {
    Delivery: "delivered",
    Complaint: "complained",
    Bounce: bounce?.bounceType === "Permanent" ? "bounced" : null,
    Subscription:
      subscription?.contactList === "roota-marketing" ? "unsubscribed" : null,
  };
  if (!Object.hasOwn(states, eventType)) return null;
  const state = states[eventType];
  if (!state) return null;
  return {
    email,
    state,
    job_id: mail.messageId,
    metadata: studioId
      ? { studio_notification_id: studioId }
      : { message_id: messageId! },
  };
}
