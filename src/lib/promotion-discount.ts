import { parsePercentToBps, parseRupees } from "@/lib/money";

/** Exact integer-paise campaign discount calculation shared by booking and tests. */
export function calculatePromotionDiscount(subtotal: bigint, discountType: "PERCENT" | "FIXED", value: string, maxDiscount: string | null): bigint {
  if (subtotal <= 0n) return 0n;
  let discount = discountType === "PERCENT"
    ? (subtotal * BigInt(parsePercentToBps(value))) / 10_000n
    : parseRupees(value);
  if (maxDiscount !== null) {
    const cap = parseRupees(maxDiscount);
    if (discount > cap) discount = cap;
  }
  return discount > subtotal ? subtotal : discount;
}
