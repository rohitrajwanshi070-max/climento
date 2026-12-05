import "server-only";

import { createHmac, randomBytes } from "node:crypto";
import { requireEnv } from "@/lib/env";

export interface SignedAblyTokenRequest {
  keyName: string;
  ttl: number;
  capability: string;
  clientId: string;
  timestamp: number;
  nonce: string;
  mac: string;
}

/**
 * Creates a short-lived, channel-scoped Ably TokenRequest.
 * The API key secret is used only on the server; browsers receive this signed
 * request and exchange it for a subscribe-only Ably token.
 */
export function createSignedAblyTokenRequest(
  apiKey: string,
  channelName: string,
  clientId: string,
  timestamp = Date.now(),
  nonce = randomBytes(16).toString("hex"),
): SignedAblyTokenRequest {
  const separator = apiKey.indexOf(":");
  if (separator <= 0 || separator === apiKey.length - 1) {
    throw new Error("ABLY_API_KEY must contain an Ably key name and secret separated by a colon.");
  }
  if (!channelName.startsWith("climento-booking-") || !clientId || clientId.length > 128) {
    throw new Error("Invalid Ably token scope.");
  }
  if (nonce.length < 16) throw new Error("Ably token nonce must contain at least 16 characters.");

  const keyName = apiKey.slice(0, separator);
  const secret = apiKey.slice(separator + 1);
  const ttl = 60 * 60 * 1000;
  const capability = JSON.stringify({ [channelName]: ["subscribe"] });
  const canonicalRequest = [
    keyName,
    String(ttl),
    capability,
    clientId,
    String(timestamp),
    nonce,
  ].join("\n") + "\n";
  const mac = createHmac("sha256", secret).update(canonicalRequest, "utf8").digest("base64");

  return { keyName, ttl, capability, clientId, timestamp, nonce, mac };
}

export function createBookingChatTokenRequest(channelName: string, clientId: string): SignedAblyTokenRequest {
  return createSignedAblyTokenRequest(requireEnv("ABLY_API_KEY"), channelName, clientId);
}

/**
 * Publish only a small invalidation signal. PostgreSQL remains the source of
 * truth for message content, ordering, edits, deletes, and read receipts.
 */
export async function publishBookingChatEvent(
  channelName: string,
  name: "message" | "message-updated" | "message-deleted" | "read",
  data: Record<string, string>,
): Promise<void> {
  const apiKey = requireEnv("ABLY_API_KEY");
  const response = await fetch(
    `https://rest.ably.io/channels/${encodeURIComponent(channelName)}/messages`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(apiKey, "utf8").toString("base64")}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ name, data }),
      cache: "no-store",
      signal: AbortSignal.timeout(5_000),
    },
  );
  if (!response.ok) {
    throw new Error(`Ably publish failed with HTTP ${response.status}.`);
  }
}
