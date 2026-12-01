import { describe, expect, it } from "vitest";
import { createSupportTicketSchema, supportMessageSchema, supportStatusSchema } from "@/features/support/schemas";

describe("support ticket validation", () => {
  it("accepts a valid support request with or without a booking", () => {
    expect(createSupportTicketSchema.safeParse({
      subject: "Help with my booking",
      message: "I need help changing the event details for my booking.",
      bookingId: "booking_123",
    }).success).toBe(true);
    expect(createSupportTicketSchema.safeParse({
      subject: "Account help",
      message: "I cannot access a setting in my account.",
    }).success).toBe(true);
  });

  it("rejects short subjects, short messages and oversized fields", () => {
    expect(createSupportTicketSchema.safeParse({ subject: "Help", message: "Please help me." }).success).toBe(false);
    expect(createSupportTicketSchema.safeParse({ subject: "Booking support", message: "Help" }).success).toBe(false);
    expect(createSupportTicketSchema.safeParse({ subject: "x".repeat(121), message: "This is a sufficiently long support message." }).success).toBe(false);
  });

  it("validates ticket replies and supported status changes", () => {
    expect(supportMessageSchema.safeParse({ ticketId: "ticket_123", message: "Here are the details you requested." }).success).toBe(true);
    expect(supportMessageSchema.safeParse({ ticketId: "ticket_123", message: "" }).success).toBe(false);
    expect(supportStatusSchema.safeParse({ ticketId: "ticket_123", status: "IN_PROGRESS" }).success).toBe(true);
    expect(supportStatusSchema.safeParse({ ticketId: "ticket_123", status: "REFUNDED" }).success).toBe(false);
  });
});
