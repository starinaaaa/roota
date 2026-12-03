import "server-only";
import { configuredEmailSender } from "./send-provider-email";
import type { EmailMessage } from "./unisender-transport";

export async function sendEmail(message: EmailMessage, kind = "order_created") {
  if (process.env.CUSTOMER_EMAILS_ENABLED !== "true")
    return { state: "disabled" as const };
  const send = configuredEmailSender(kind, process.env);
  if (!send) return { state: "unconfigured" as const };
  return send(message);
}
