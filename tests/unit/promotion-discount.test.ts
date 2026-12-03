import { describe, expect, it } from "vitest";
import { calculatePromotionDiscount } from "@/lib/promotion-discount";
import { parseRupees, toDecimalString } from "@/lib/money";
import { bookingRequestSchema } from "@/features/bookings/schemas";

const booking = { serviceId: "service_1", packageId: "package_1", availabilitySlotId: "slot_1", eventName: "Wedding" };

describe("promotion discount calculation", () => {
  it("calculates percentage discounts exactly in paise", () => {
    expect(toDecimalString(calculatePromotionDiscount(parseRupees("999.99"), "PERCENT", "10", null))).toBe("99.99");
  });
  it("respects the maximum discount cap", () => {
    expect(toDecimalString(calculatePromotionDiscount(parseRupees("10000"), "PERCENT", "25", "500"))).toBe("500.00");
  });
  it("supports fixed discounts without exceeding the subtotal", () => {
    expect(toDecimalString(calculatePromotionDiscount(parseRupees("300"), "FIXED", "500", null))).toBe("300.00");
  });
  it("returns zero for a zero-value subtotal", () => {
    expect(calculatePromotionDiscount(0n, "PERCENT", "10", null)).toBe(0n);
  });
  it("normalizes valid booking codes and rejects malformed codes", () => {
    expect(bookingRequestSchema.parse({ ...booking, promotionCode: " summer_25 " }).promotionCode).toBe("SUMMER_25");
    expect(bookingRequestSchema.safeParse({ ...booking, promotionCode: "SAVE 25" }).success).toBe(false);
    expect(bookingRequestSchema.safeParse({ ...booking, promotionCode: "X".repeat(33) }).success).toBe(false);
  });
});
