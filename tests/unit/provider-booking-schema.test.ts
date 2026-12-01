import { describe, expect, it } from "vitest";
import { providerBookingDecisionSchema } from "@/features/bookings/provider-schemas";

describe("providerBookingDecisionSchema", () => {
  it("accepts an accept or reject decision with a booking id", () => {
    expect(providerBookingDecisionSchema.safeParse({ bookingId: "booking_123", decision: "ACCEPT" }).success).toBe(true);
    expect(providerBookingDecisionSchema.safeParse({ bookingId: "booking_123", decision: "REJECT" }).success).toBe(true);
  });

  it("rejects missing ids and unsupported decisions", () => {
    expect(providerBookingDecisionSchema.safeParse({ bookingId: "", decision: "ACCEPT" }).success).toBe(false);
    expect(providerBookingDecisionSchema.safeParse({ bookingId: "booking_123", decision: "CANCEL" }).success).toBe(false);
  });
});
