import { describe, expect, it } from "vitest";
import { BOOKING_PAYMENT_REVIEW_STATUSES, hasPositiveBookingPayment } from "@/lib/booking-payment-safety";

describe("booking payment safety", () => {
  it("fails closed for every non-cancelled payment lifecycle state", () => {
    expect(BOOKING_PAYMENT_REVIEW_STATUSES).toEqual([
      "CREATED",
      "PENDING",
      "AUTHORIZED",
      "FAILED",
      "CAPTURED",
      "PARTIALLY_REFUNDED",
      "REFUNDED",
    ]);
  });

  it("compares recorded rupee amounts exactly without floating-point conversion", () => {
    expect(hasPositiveBookingPayment("0.00")).toBe(false);
    expect(hasPositiveBookingPayment("0.01")).toBe(true);
    expect(hasPositiveBookingPayment("125000.50")).toBe(true);
  });
});
