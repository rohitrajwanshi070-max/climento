import { describe, expect, it } from "vitest";
import {
  escapeNotificationHtml,
  resolveNotificationDestination,
} from "@/lib/notifications/email-content";

describe("notification email content safety", () => {
  const baseUrl = "https://climento.example/app";

  it("resolves relative paths against the configured app origin", () => {
    expect(resolveNotificationDestination("/notifications", baseUrl))
      .toBe("https://climento.example/notifications");
  });

  it("allows absolute links only when they share the configured app origin", () => {
    expect(resolveNotificationDestination("https://climento.example/bookings/123", baseUrl))
      .toBe("https://climento.example/bookings/123");
    expect(resolveNotificationDestination("https://attacker.example/phishing", baseUrl))
      .toBeNull();
  });

  it("rejects protocol-relative, javascript and malformed destinations", () => {
    expect(resolveNotificationDestination("//attacker.example/path", baseUrl)).toBeNull();
    expect(resolveNotificationDestination("javascript:alert(1)", baseUrl)).toBeNull();
    expect(resolveNotificationDestination("https://climento.example/path", "not a url")).toBeNull();
    expect(resolveNotificationDestination("/notifications", undefined)).toBeNull();
    expect(resolveNotificationDestination("", baseUrl)).toBeNull();
  });

  it("escapes ampersands, angle brackets, quotes and apostrophes", () => {
    expect(escapeNotificationHtml(`<img src="x" onerror='alert(1)'>&`))
      .toBe("&lt;img src=&quot;x&quot; onerror=&#39;alert(1)&#39;&gt;&amp;");
  });
});
