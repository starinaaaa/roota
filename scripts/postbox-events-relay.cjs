const { createHmac } = require("node:crypto");

exports.handler = async ({ messages }) => {
  const secret = process.env.POSTBOX_WEBHOOK_SECRET;
  if (!secret || !Array.isArray(messages))
    throw new Error("Postbox relay is not configured");
  if (!messages.length) return { statusCode: 204 };

  const body = JSON.stringify(messages);
  const signature = createHmac("sha256", secret).update(body).digest("hex");
  const response = await fetch("https://roota.moscow/api/email/postbox", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-roota-signature": signature,
    },
    body,
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  // Fail the invocation so the stream trigger can retry the batch.
  if (!response.ok)
    throw new Error(`Roota did not accept Postbox events (${response.status})`);
  return { statusCode: 204 };
};
