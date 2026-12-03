import { describe, expect, it } from "vitest";
import { isSameOriginRequest } from "@/lib/security/origin";

describe("same-origin API request guard", () => {
  it("accepts an exact same-origin Origin header", () => {
    const request = new Request("https://climento.example/api/payments/orders", {
      method: "POST",
      headers: { origin: "https://climento.example" },
    });
    expect(isSameOriginRequest(request)).toBe(true);
  });

  it("rejects a foreign or malformed Origin header", () => {
    expect(isSameOriginRequest(new Request("https://climento.example/api", {
      method: "POST",
      headers: { origin: "https://attacker.example" },
    }))).toBe(false);
    expect(isSameOriginRequest(new Request("https://climento.example/api", {
      method: "POST",
      headers: { origin: "not a URL" },
    }))).toBe(false);
  });

  it("requires an explicit same-origin fetch marker when Origin is absent", () => {
    expect(isSameOriginRequest(new Request("https://climento.example/api", {
      method: "POST",
      headers: { "sec-fetch-site": "same-origin" },
    }))).toBe(true);
    expect(isSameOriginRequest(new Request("https://climento.example/api", {
      method: "POST",
      headers: { "sec-fetch-site": "cross-site" },
    }))).toBe(false);
  });
});
