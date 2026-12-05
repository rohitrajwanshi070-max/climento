import { describe, expect, it } from "vitest";
import { buildContentSecurityPolicy } from "@/lib/security/csp";

describe("content security policy", () => {
  it("uses the request nonce and blocks inline script attributes", () => {
    const policy = buildContentSecurityPolicy("dGVzdC1ub25jZQ==", true);
    expect(policy).toContain("script-src 'self' https://checkout.razorpay.com 'nonce-dGVzdC1ub25jZQ==' 'strict-dynamic'");
    expect(policy).toContain("script-src-attr 'none'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
  });

  it("allows the app and Cloudinary for required media/network access", () => {
    const policy = buildContentSecurityPolicy("nonce", true);
    expect(policy).toContain("img-src 'self' data: blob: https://res.cloudinary.com");
    expect(policy).toContain("connect-src 'self' https://api.cloudinary.com https://res.cloudinary.com https://api.razorpay.com https://rest.ably.io https://*.ably.io https://*.ably.net wss://*.ably.io wss://*.ably.net wss://*.ably-realtime.com");
    expect(policy).toContain("frame-src https://api.razorpay.com https://checkout.razorpay.com https://*.razorpay.com");
    expect(policy).toContain("media-src 'self' blob: https://res.cloudinary.com");
  });

  it("does not enable development-only sources in production", () => {
    const policy = buildContentSecurityPolicy("nonce", true);
    expect(policy).not.toContain("'unsafe-eval'");
    expect(policy).not.toContain("ws: wss:");
    expect(policy).toContain("upgrade-insecure-requests");
  });

  it("allows Next.js development tooling only outside production", () => {
    const policy = buildContentSecurityPolicy("nonce", false);
    expect(policy).toContain("'unsafe-eval'");
    expect(policy).toContain("ws: wss:");
    expect(policy).not.toContain("upgrade-insecure-requests");
  });
});
