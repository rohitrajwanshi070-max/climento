import "server-only";
import { getEnv } from "@/lib/env";
import type { EmailMessage } from "./types";

export interface SendResult {
  delivered: boolean;
}

function logDevelopmentEmail(message: EmailMessage): void {
  const line = "=".repeat(72);
  console.log(
    [
      "",
      line,
      "EMAIL (development: printed here, not sent)",
      `To:      ${message.to}`,
      `Subject: ${message.subject}`,
      "",
      message.text,
      line,
      "",
    ].join("\n"),
  );
}

/**
 * Sends through Resend when configured. The provider is deliberately isolated
 * behind this adapter so the rest of the auth/notification code never handles
 * provider credentials or HTTP details.
 *
 * Production without credentials fails closed: callers receive delivered=false
 * and must not tell a user that an email was sent.
 */
export async function sendEmail(message: EmailMessage): Promise<SendResult> {
  const env = getEnv();

  if (env.NODE_ENV !== "production") {
    logDevelopmentEmail(message);
    return { delivered: true };
  }

  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    console.error("[email] RESEND_API_KEY and EMAIL_FROM are required for production delivery.");
    return { delivered: false };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.EMAIL_FROM,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
      signal: AbortSignal.timeout(10_000),
      cache: "no-store",
    });

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 500);
      console.error(`[email] Resend rejected delivery (HTTP ${response.status}): ${detail}`);
      return { delivered: false };
    }

    return { delivered: true };
  } catch (error) {
    console.error("[email] Resend delivery failed", error);
    return { delivered: false };
  }
}
