import { describe, expect, it } from "vitest";
import { createSupportTicketSchema } from "@/features/support/schemas";

describe("support ticket request validation", () => {
  const valid = {
    subject: "Please review my booking",
    message: "I need help with this booking and would like the team to review it.",
  };

  it("keeps ordinary support requests compatible with an optional booking reference", () => {
    expect(createSupportTicketSchema.parse(valid)).toMatchObject({ ...valid, bookingId: "" });
    expect(createSupportTicketSchema.parse({ ...valid, bookingId: "booking_123" }).bookingId).toBe("booking_123");
  });

  it("accepts the explicit paid-cancellation review request type", () => {
    expect(createSupportTicketSchema.parse({
      ...valid,
      bookingId: "booking_123",
      requestType: "PAID_CANCELLATION",
    })).toMatchObject({ bookingId: "booking_123", requestType: "PAID_CANCELLATION" });
  });

  it("rejects unsupported request types and malformed booking references", () => {
    expect(createSupportTicketSchema.safeParse({ ...valid, requestType: "AUTOMATIC_REFUND" }).success).toBe(false);
    expect(createSupportTicketSchema.safeParse({ ...valid, bookingId: "x".repeat(65) }).success).toBe(false);
  });

  it("requires a meaningful subject and message", () => {
    expect(createSupportTicketSchema.safeParse({ ...valid, subject: "help" }).success).toBe(false);
    expect(createSupportTicketSchema.safeParse({ ...valid, message: "no" }).success).toBe(false);
  });
});
