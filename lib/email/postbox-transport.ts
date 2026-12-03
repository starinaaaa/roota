import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { setTimeout as delay } from "node:timers/promises";
import type { EmailMessage, EmailResult } from "./unisender-transport";

const sender = "hello@roota.moscow";
let nextSendAt = 0;

export async function sendPostboxEmail(
  message: EmailMessage,
  options: {
    accessKeyId: string;
    secretAccessKey: string;
    configurationSet: string;
    marketing: boolean;
  },
  client = new SESv2Client({
    region: "ru-central1",
    endpoint: "https://postbox.cloud.yandex.net",
    credentials: {
      accessKeyId: options.accessKeyId,
      secretAccessKey: options.secretAccessKey,
    },
    maxAttempts: 1,
  }),
): Promise<EmailResult> {
  if (
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(message.to) ||
    !message.idempotenceKey ||
    /[\r\n]/.test(message.subject) ||
    !message.subject ||
    !message.html ||
    !message.plaintext
  )
    return { state: "rejected" };

  const command = new SendEmailCommand({
    FromEmailAddress: `ROOTA <${sender}>`,
    ReplyToAddresses: [sender],
    Destination: { ToAddresses: [message.to] },
    ConfigurationSetName: options.configurationSet,
    EmailTags: Object.entries(message.metadata ?? {}).map(([Name, Value]) => ({
      Name,
      Value,
    })),
    ListManagementOptions: options.marketing
      ? { ContactListName: "roota-marketing" }
      : undefined,
    Content: {
      Simple: {
        Subject: { Data: message.subject, Charset: "UTF-8" },
        Body: {
          Html: { Data: message.html, Charset: "UTF-8" },
          Text: { Data: message.plaintext, Charset: "UTF-8" },
        },
      },
    },
  });

  // The default cloud quota is one outgoing message per second.
  const now = Date.now();
  const slot = Math.max(now, nextSendAt);
  nextSendAt = slot + 1050;
  if (slot > now) await delay(slot - now);

  try {
    const result = await client.send(command, {
      abortSignal: AbortSignal.timeout(15000),
    });
    return result.MessageId
      ? { state: "accepted", jobId: result.MessageId }
      : { state: "unknown" };
  } catch (error) {
    const status = (error as { $metadata?: { httpStatusCode?: number } } | null)
      ?.$metadata?.httpStatusCode;
    // Transport failures and server errors can occur after acceptance.
    return status && status >= 400 && status < 500 && status !== 408
      ? { state: "rejected", httpStatus: status }
      : { state: "unknown" };
  }
}
