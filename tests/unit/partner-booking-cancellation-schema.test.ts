import { describe, expect, it } from "vitest";
import { partnerBookingCancellationSchema } from "@/features/bookings/partner-cancellation-schemas";

describe("partner booking cancellation validation", () => {
  it("accepts a booking and a meaningful cancellation reason", () => {
    expect(partnerBookingCancellationSchema.safeParse({ bookingId: "booking_1", reason: "Our team is unavailable on the scheduled date." }).success).toBe(true);
  });
  it("rejects missing booking identifiers and short reasons", () => {
    expect(partnerBookingCancellationSchema.safeParse({ bookingId: "", reason: "Changed" }).success).toBe(false);
  });
  it("caps cancellation reason length", () => {
    expect(partnerBookingCancellationSchema.safeParse({ bookingId: "booking_1", reason: "x".repeat(501) }).success).toBe(false);
  });
});
