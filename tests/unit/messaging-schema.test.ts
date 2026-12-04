import { describe, expect, it } from "vitest";
import { loadOlderMessagesSchema, sendBookingMessageSchema } from "@/features/messaging/schemas";

describe("booking messaging schemas", () => {
  it("accepts a trimmed message with a valid booking id", () => {
    expect(sendBookingMessageSchema.parse({ bookingId: "booking_123", body: "  Hello there  " })).toEqual({
      bookingId: "booking_123",
      body: "Hello there",
    });
  });

  it("rejects an empty message", () => {
    expect(sendBookingMessageSchema.safeParse({ bookingId: "booking_123", body: "   " }).success).toBe(false);
  });

  it("rejects messages longer than 4,000 characters", () => {
    expect(sendBookingMessageSchema.safeParse({ bookingId: "booking_123", body: "x".repeat(4001) }).success).toBe(false);
  });

  it("requires a valid pagination cursor", () => {
    expect(loadOlderMessagesSchema.safeParse({ bookingId: "booking_123", beforeMessageId: "message_123" }).success).toBe(true);
    expect(loadOlderMessagesSchema.safeParse({ bookingId: "booking_123", beforeMessageId: "" }).success).toBe(false);
  });
});
