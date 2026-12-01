import { describe, expect, it } from "vitest";
import { customerRescheduleRequestSchema, providerRescheduleDecisionSchema } from "@/features/bookings/reschedule-schemas";

describe("booking reschedule schemas", () => {
  it("accepts a valid customer reschedule request", () => {
    expect(customerRescheduleRequestSchema.safeParse({ bookingId: "booking_1", availabilitySlotId: "slot_1", message: "Our event date changed." }).success).toBe(true);
  });
  it("requires both booking and availability identifiers", () => {
    expect(customerRescheduleRequestSchema.safeParse({ bookingId: "", availabilitySlotId: "" }).success).toBe(false);
  });
  it("limits the optional message to 500 characters", () => {
    expect(customerRescheduleRequestSchema.safeParse({ bookingId: "booking_1", availabilitySlotId: "slot_1", message: "x".repeat(501) }).success).toBe(false);
  });
  it("accepts only approve or reject decisions", () => {
    expect(providerRescheduleDecisionSchema.safeParse({ requestId: "request_1", decision: "APPROVE" }).success).toBe(true);
    expect(providerRescheduleDecisionSchema.safeParse({ requestId: "request_1", decision: "CANCEL" }).success).toBe(false);
  });
});
