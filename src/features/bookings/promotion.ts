import "server-only";
import type { Prisma } from "@prisma/client";
import { parseRupees } from "@/lib/money";
import { calculatePromotionDiscount } from "@/lib/promotion-discount";

type PromotionResult =
  | { ok: true; promotionId: string | null; discount: bigint }
  | { ok: false; error: string };

/** Validates and atomically reserves one campaign use inside the booking transaction. */
export async function reserveBookingPromotion(
  tx: Prisma.TransactionClient,
  rawCode: string | undefined,
  subtotal: bigint,
): Promise<PromotionResult> {
  const code = rawCode?.trim().toUpperCase();
  if (!code) return { ok: true, promotionId: null, discount: 0n };

  const now = new Date();
  const promotion = await tx.promotion.findUnique({
    where: { code },
    select: { id: true, discountType: true, value: true, maxDiscount: true, minBookingAmount: true, startsAt: true, endsAt: true, usageLimit: true, usedCount: true, isActive: true },
  });
  if (!promotion || !promotion.isActive) return { ok: false, error: "This promotion code is not available." };
  if (promotion.startsAt && promotion.startsAt > now) return { ok: false, error: "This promotion code is not active yet." };
  if (promotion.endsAt && promotion.endsAt <= now) return { ok: false, error: "This promotion code has expired." };
  if (promotion.usageLimit !== null && promotion.usedCount >= promotion.usageLimit) return { ok: false, error: "This promotion code has reached its usage limit." };
  if (promotion.minBookingAmount && subtotal < parseRupees(promotion.minBookingAmount.toString())) {
    return { ok: false, error: "Your package amount does not meet this promotion's minimum booking value." };
  }

  const discount = calculatePromotionDiscount(subtotal, promotion.discountType, promotion.value.toString(), promotion.maxDiscount?.toString() ?? null);
  if (discount <= 0n) return { ok: false, error: "This promotion does not produce a valid discount for this booking." };

  const claimed = await tx.promotion.updateMany({
    where: {
      id: promotion.id,
      isActive: true,
      OR: [{ startsAt: null }, { startsAt: { lte: now } }],
      AND: [{ OR: [{ endsAt: null }, { endsAt: { gt: now } }] }],
      ...(promotion.usageLimit === null ? {} : { usedCount: { lt: promotion.usageLimit } }),
    },
    data: { usedCount: { increment: 1 } },
  });
  if (claimed.count !== 1) return { ok: false, error: "This promotion is no longer available. Refresh and try another code." };
  return { ok: true, promotionId: promotion.id, discount };
}


/** Release a campaign reservation after a guarded payment-free booking transition, in the same transaction. */
export async function releaseBookingPromotion(tx: Prisma.TransactionClient, bookingId: string): Promise<boolean> {
  const booking = await tx.booking.findUnique({ where: { id: bookingId }, select: { promotionId: true } });
  if (!booking?.promotionId) return false;
  const released = await tx.promotion.updateMany({
    where: { id: booking.promotionId, usedCount: { gt: 0 } },
    data: { usedCount: { decrement: 1 } },
  });
  return released.count === 1;
}
