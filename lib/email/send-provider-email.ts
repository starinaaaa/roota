import { emailProviderKey, isServiceEmail } from "./provider-config";
import { sendPostboxEmail } from "./postbox-transport";
import { sendUnisenderEmail, type EmailMessage } from "./unisender-transport";

type Environment = Record<string, string | undefined>;

export function configuredEmailSender(kind: string, env: Environment) {
  if (env.EMAIL_PROVIDER === "postbox") {
    const accessKeyId = env.POSTBOX_ACCESS_KEY_ID;
    const secretAccessKey = env.POSTBOX_SECRET_ACCESS_KEY;
    const serviceConfiguration = env.POSTBOX_SERVICE_CONFIGURATION;
    const marketingConfiguration = env.POSTBOX_MARKETING_CONFIGURATION;
    if (
      !accessKeyId ||
      !secretAccessKey ||
      !serviceConfiguration ||
      !marketingConfiguration ||
      serviceConfiguration === marketingConfiguration ||
      !env.POSTBOX_WEBHOOK_SECRET
    )
      return undefined;
    const marketing = !isServiceEmail(kind);
    return (message: EmailMessage) =>
      sendPostboxEmail(message, {
        accessKeyId,
        secretAccessKey,
        configurationSet: marketing
          ? marketingConfiguration
          : serviceConfiguration,
        marketing,
      });
  }
  if (env.EMAIL_PROVIDER && env.EMAIL_PROVIDER !== "unisender")
    return undefined;
  const key = emailProviderKey(kind, env);
  return key
    ? (message: EmailMessage, request?: typeof fetch) =>
        sendUnisenderEmail(key, message, request)
    : undefined;
}
