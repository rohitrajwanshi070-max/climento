import { describe, expect, it } from "vitest";
import { readJsonBody } from "@/lib/security/request-body";

describe("bounded JSON request reader", () => {
  it("parses valid JSON with the expected content type", async () => {
    const request = new Request("https://climento.example/api", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ bookingId: "booking_123" }),
    });
    await expect(readJsonBody(request)).resolves.toEqual({ bookingId: "booking_123" });
  });

  it("rejects missing or non-JSON content types", async () => {
    const missing = new Request("https://climento.example/api", { method: "POST", body: "{}" });
    const text = new Request("https://climento.example/api", {
      method: "POST",
      headers: { "content-type": "text/plain" },
      body: "{}",
    });
    await expect(readJsonBody(missing)).resolves.toBeNull();
    await expect(readJsonBody(text)).resolves.toBeNull();
  });

  it("rejects malformed and oversized JSON bodies", async () => {
    const malformed = new Request("https://climento.example/api", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{",
    });
    const oversized = new Request("https://climento.example/api", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ value: "x".repeat(100) }),
    });
    await expect(readJsonBody(malformed)).resolves.toBeNull();
    await expect(readJsonBody(oversized, 20)).resolves.toBeNull();
  });
});
