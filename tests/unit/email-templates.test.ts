import { describe, expect, it } from "vitest";
import { agencyInvitationEmail } from "@/lib/email/templates";

describe("agency invitation email", () => {
  it("includes the invited role, agency, expiry and accept link in text and HTML", () => {
    const message = agencyInvitationEmail({
      to: "member@example.com",
      name: "Riya",
      agencyName: "North Star Studio",
      role: "VIDEOGRAPHER",
      url: "https://climento.example/agency/invitations/opaque-token",
    });
    expect(message.to).toBe("member@example.com");
    expect(message.subject).toContain("North Star Studio");
    expect(message.text).toContain("videographer");
    expect(message.text).toContain("7 days");
    expect(message.text).toContain("Create an account or sign in");
    expect(message.text).toContain("https://climento.example/agency/invitations/opaque-token");
    expect(message.html).toContain("North Star Studio");
    expect(message.html).toContain("View invitation");
  });

  it("escapes agency-controlled HTML content", () => {
    const message = agencyInvitationEmail({
      to: "member@example.com",
      name: "Riya",
      agencyName: '<img src=x onerror="alert(1)">',
      role: "EDITOR",
      url: "https://climento.example/agency/invitations/opaque-token",
    });
    expect(message.html).not.toContain("<img");
    expect(message.html).toContain("&lt;img");
  });
});
