import { describe, expect, it } from "vitest";
import { customerBookingCancellationSchema } from "@/features/bookings/customer-cancellation-schemas";

describe("customer booking cancellation schema", () => {
  it("accepts a booking id and a clear cancellation reason", () => {
    expect(customerBookingCancellationSchema.safeParse({
      bookingId: "booking_123",
      reason: "Our event date has changed.",
    }).success).toBe(true);
  });

  it("requires a booking id", () => {
    expect(customerBookingCancellationSchema.safeParse({
      bookingId: "",
      reason: "Our event date has changed.",
    }).success).toBe(false);
  });

  it("rejects cancellation reasons that are too short", () => {
    const result = customerBookingCancellationSchema.safeParse({
      bookingId: "booking_123",
      reason: "Changed",
    });
    expect(result.success).toBe(false);
  });

  it("limits cancellation reasons to 500 characters", () => {
    const result = customerBookingCancellationSchema.safeParse({
      bookingId: "booking_123",
      reason: "x".repeat(501),
    });
    expect(result.success).toBe(false);
  });
});
