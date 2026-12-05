import { describe, expect, it } from "vitest";
import { detectOffPlatformContact } from "@/lib/off-platform-contact";

describe("off-platform contact detection", () => {
  it.each([
    ["Indian mobile number", "Call me at 9876543210", "PHONE_NUMBER"],
    ["mobile number split by punctuation", "Call me at 98 76-54.32(10)", "PHONE_NUMBER"],
    ["country-prefixed mobile number", "WhatsApp +91 98765 43210", "PHONE_NUMBER"],
    ["email address", "Write to studio@example.in", "EMAIL_ADDRESS"],
    ["email with textual separators", "Write to studio at example dot in", "EMAIL_ADDRESS"],
    ["email with bracket separators", "Write to studio [at] example [dot] in", "EMAIL_ADDRESS"],
    ["UPI handle", "Pay rohitraj@okaxis", "UPI_ID"],
    ["UPI handle with textual separator", "Pay rohitraj at okaxis", "UPI_ID"],
    ["direct payment request", "Please pay me directly outside the platform", "DIRECT_PAYMENT_REQUEST"],
    ["QR payment request", "Scan our QR to complete the payment", "DIRECT_PAYMENT_REQUEST"],
  ])("detects %s", (_label, message, expected) => {
    expect(detectOffPlatformContact(message)).toContain(expected);
  });

  it("normalizes full-width characters and invisible separators before detection", () => {
    expect(detectOffPlatformContact("Call ９８７６５４３２１０")).toContain("PHONE_NUMBER");
    expect(detectOffPlatformContact("studio\u200B@example.in")).toContain("EMAIL_ADDRESS");
  });

  it.each([
    "The wedding starts at 7 pm near the main hall.",
    "Please upload the edited photos to the booking gallery.",
    "The studio has two cameras and one drone.",
    "The customer will pay through the Climento booking checkout.",
  ])("does not flag ordinary booking discussion: %s", (message) => {
    expect(detectOffPlatformContact(message)).toEqual([]);
  });
});
