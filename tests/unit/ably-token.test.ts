import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createSignedAblyTokenRequest } from "@/features/messaging/ably";

describe("Ably booking chat token requests", () => {
  it("signs a short-lived subscribe-only token for one booking channel and one user", () => {
    const apiKey = "app-id.key-id:very-secret-value";
    const channelName = "climento-booking-conversation123";
    const clientId = "user_123";
    const timestamp = 1_800_000_000_000;
    const nonce = "0123456789abcdef0123456789abcdef";

    const request = createSignedAblyTokenRequest(apiKey, channelName, clientId, timestamp, nonce);

    expect(request.keyName).toBe("app-id.key-id");
    expect(request.ttl).toBe(60 * 60 * 1000);
    expect(request.clientId).toBe(clientId);
    expect(request.timestamp).toBe(timestamp);
    expect(request.nonce).toBe(nonce);
    expect(JSON.parse(request.capability)).toEqual({
      [channelName]: ["subscribe"],
    });

    const canonical = [
      request.keyName,
      String(request.ttl),
      request.capability,
      request.clientId,
      String(request.timestamp),
      request.nonce,
    ].join("\n") + "\n";
    const expectedMac = createHmac("sha256", "very-secret-value")
      .update(canonical, "utf8")
      .digest("base64");
    expect(request.mac).toBe(expectedMac);
  });

  it("rejects malformed keys and channels outside the booking namespace", () => {
    expect(() => createSignedAblyTokenRequest("not-a-key", "climento-booking-x", "user_1")).toThrow();
    expect(() => createSignedAblyTokenRequest("app:key-secret", "other-channel", "user_1")).toThrow();
  });
});
