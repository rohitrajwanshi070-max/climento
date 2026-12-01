import { describe, expect, it } from "vitest";
import { passwordResetEmail, verificationEmail } from "@/lib/email/templates";
import { enforceRateLimit } from "@/lib/auth/limits";
import { safeNextPath } from "@/lib/auth/redirect";
import { generateToken, hashToken } from "@/lib/auth/tokens";
import { RateLimitedError } from "@/lib/errors";

describe("tokens", () => {
  it("generates long, unique, URL-safe tokens", () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const token = generateToken();
      expect(token.length >= 43).toBe(true);
      expect(/^[A-Za-z0-9_-]+$/.test(token)).toBe(true);
      seen.add(token);
    }
    expect(seen.size).toBe(200);
  });

  it("hashes deterministically to 64 hex characters and never returns the token", () => {
    const token = generateToken();
    expect(hashToken(token)).toBe(hashToken(token));
    expect(/^[0-9a-f]{64}$/.test(hashToken(token))).toBe(true);
    expect(hashToken(token).includes(token)).toBe(false);
    expect(hashToken(token) === hashToken(token + "x")).toBe(false);
  });
});

describe("safeNextPath", () => {
  it("allows plain same-site paths", () => {
    expect(safeNextPath("/customer")).toBe("/customer");
    expect(safeNextPath("/account?tab=security", "/")).toBe("/account?tab=security");
    expect(safeNextPath("  /provider  ")).toBe("/provider");
  });

  it("blocks anything that could leave the site", () => {
    for (const bad of [
      "https://evil.example",
      "http://evil.example/x",
      "//evil.example",
      "/\\evil.example",
      "javascript:alert(1)",
      "evil.example",
      "/ok\nSet-Cookie: x=1",
      "/ok\\path",
      "",
      "   ",
    ]) {
      expect(safeNextPath(bad, "/fallback")).toBe("/fallback");
    }
    expect(safeNextPath(undefined, "/fallback")).toBe("/fallback");
    expect(safeNextPath(42, "/fallback")).toBe("/fallback");
    expect(safeNextPath("/" + "a".repeat(400), "/fallback")).toBe("/fallback");
  });
});

describe("email templates", () => {
  const url = "http://localhost:3000/verify-email?token=abc_DEF-123";

  it("verification email carries the link in both text and html", () => {
    const mail = verificationEmail({ to: "a@example.com", name: "Asha", url });
    expect(mail.to).toBe("a@example.com");
    expect(mail.subject).toContain("Verify");
    expect(mail.text).toContain(url);
    expect(mail.html).toContain(url);
  });

  it("reset email mentions the one-hour, single-use rule", () => {
    const mail = passwordResetEmail({ to: "a@example.com", name: "Asha", url });
    expect(mail.subject).toContain("Reset");
    expect(mail.text).toContain("1 hour");
    expect(mail.text).toContain(url);
  });

  it("escapes HTML in names and links", () => {
    const mail = verificationEmail({ to: "a@example.com", name: '<script>alert("x")</script>', url: 'http://x.test/?a="b"&c=<d>' });
    expect(mail.html.includes("<script>")).toBe(false);
    expect(mail.html).toContain("&lt;script&gt;");
    expect(mail.html.includes('"b"')).toBe(false);
  });
});

describe("auth rate limits", () => {
  it("allows ten login attempts per email, then blocks with a retry time", () => {
    const key = "limit-test-" + generateToken(6);
    for (let i = 0; i < 10; i++) enforceRateLimit("loginEmail", key);
    let error: unknown;
    try {
      enforceRateLimit("loginEmail", key);
    } catch (caught) {
      error = caught;
    }
    expect(error instanceof RateLimitedError).toBe(true);
    expect((error as RateLimitedError).retryAfterSeconds > 0).toBe(true);
  });

  it("counts each key separately", () => {
    const a = "limit-a-" + generateToken(6);
    const b = "limit-b-" + generateToken(6);
    for (let i = 0; i < 10; i++) enforceRateLimit("loginEmail", a);
    expect(() => enforceRateLimit("loginEmail", b)).not.toThrow();
  });
});
