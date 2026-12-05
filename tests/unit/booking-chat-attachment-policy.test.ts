import { describe, expect, it } from "vitest";
import { getBookingChatAttachmentRule, isValidBookingChatStorageKey, sanitizeBookingChatFileName } from "@/lib/booking-chat-attachment-policy";

describe("booking chat attachment policy", () => {
  it("allows only supported images and PDF within 10 MB", () => {
    expect(getBookingChatAttachmentRule("image/jpeg", 1024)?.resourceType).toBe("image");
    expect(getBookingChatAttachmentRule("application/pdf", 1024)?.mediaType).toBe("DOCUMENT");
    expect(getBookingChatAttachmentRule("image/svg+xml", 1024)).toBeNull();
    expect(getBookingChatAttachmentRule("application/pdf", 10 * 1024 * 1024 + 1)).toBeNull();
    expect(getBookingChatAttachmentRule("image/png", 0)).toBeNull();
  });
  it("binds cloud storage keys to one booking and a UUID leaf", () => {
    const id = "123e4567-e89b-12d3-a456-426614174000";
    expect(isValidBookingChatStorageKey(`climento/bookings/booking-1/chat/${id}`, "booking-1")).toBe(true);
    expect(isValidBookingChatStorageKey(`climento/bookings/booking-2/chat/${id}`, "booking-1")).toBe(false);
    expect(isValidBookingChatStorageKey(`climento/bookings/booking-1/chat/../${id}`, "booking-1")).toBe(false);
  });
  it("sanitizes user-provided filenames", () => {
    expect(sanitizeBookingChatFileName("../private\\secret.pdf")).not.toContain("/");
    expect(sanitizeBookingChatFileName("")).toBe("attachment");
  });
});
