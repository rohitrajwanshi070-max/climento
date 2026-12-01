import "server-only";
import { getEnv } from "@/lib/env";
import type { EmailMessage } from "./types";

export interface SendResult {
  delivered: boolean;
}

/**
 * Development: the email is printed in the terminal where `npm run dev` runs, so verification and reset links
 * can be tested without a mail server. Production: real delivery (SMTP, plus SMS and WhatsApp) is added in
 * the notifications phase. Until then nothing is sent and delivered is false.
 */
export async function sendEmail(message: EmailMessage): Promise<SendResult> {
  if (getEnv().NODE_ENV !== "production") {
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
    return { delivered: true };
  }

  console.error(`[email] No email transport is configured, so "${message.subject}" to ${message.to} was not sent.`);
  return { delivered: false };
}
