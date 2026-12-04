import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseRupees, toDecimalString } from "@/lib/money";
import { evaluatePayoutEligibility, matchesBookingCompletionAllocation } from "@/lib/payout-eligibility";
import { createInAppNotification } from "@/features/notifications/service";

type QueueResult = { ok: true; payoutId: string } | { ok: false; error: string };

/** Reserve one fully reconciled booking payable in the manual payout review queue.
 * This deliberately does not call a bank/gateway transfer API.
 */
export async function queuePartnerPayout(adminId: string, commissionId: string): Promise<QueueResult> {
  try {
    return await prisma.$transaction(async (tx) => {
      const initial = await tx.commission.findUnique({
        where: { id: commissionId },
        select: { id: true, bookingId: true },
      });
      if (!initial) return { ok: false as const, error: "Commission allocation was not found." };

      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${initial.bookingId} FOR UPDATE`);
      const commission = await tx.commission.findUnique({
        where: { id: commissionId },
        select: {
          id: true, bookingId: true, providerId: true, agencyId: true, status: true, baseAmount: true, amount: true,
          booking: {
            select: {
              id: true, reference: true, status: true, totalAmount: true, payoutItem: { select: { id: true } },
              payments: { where: { status: { in: ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"] } }, select: { amount: true, amountRefunded: true } },
              disputes: { where: { OR: [{ status: { in: ["OPEN", "UNDER_REVIEW"] } }, { status: "RESOLVED_FOR_CUSTOMER", financialReconciledAt: null }] }, select: { id: true } },
              refunds: { where: { status: { in: ["PENDING", "PROCESSING"] } }, select: { id: true } },
            },
          },
          provider: { select: { id: true, userId: true, payoutAccounts: { where: { verifiedAt: { not: null }, gatewayFundAccountId: { not: null } }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], take: 1, select: { id: true, gatewayFundAccountId: true } } } },
          agency: { select: { id: true, ownerId: true, payoutAccounts: { where: { verifiedAt: { not: null }, gatewayFundAccountId: { not: null } }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }], take: 1, select: { id: true, gatewayFundAccountId: true } } } },
        },
      });
      if (!commission || commission.status !== "ACCRUED" || commission.booking.status !== "COMPLETED" || commission.booking.payoutItem) {
        return { ok: false as const, error: "This booking is no longer available for payout reservation." };
      }
      if (Boolean(commission.providerId) === Boolean(commission.agencyId)) {
        return { ok: false as const, error: "The partner allocation is ambiguous and requires manual financial review." };
      }
      const account = commission.provider?.payoutAccounts[0] ?? commission.agency?.payoutAccounts[0];
      if (!account?.gatewayFundAccountId) {
        return { ok: false as const, error: "A verified RazorpayX fund account is required before this payable can enter payout review." };
      }

      const capturedNet = commission.booking.payments.reduce(
        (sum, payment) => sum + parseRupees(payment.amount.toString()) - parseRupees(payment.amountRefunded.toString()), 0n,
      );
      const ledgerRows = await tx.ledgerTransaction.findMany({
        where: { sourceType: "BOOKING_COMPLETION", sourceId: commission.bookingId },
        select: { entries: { select: { accountCode: true, direction: true, amount: true } } },
      });
      const validAllocation = ledgerRows.length === 1
        && parseRupees(commission.baseAmount.toString()) === parseRupees(commission.booking.totalAmount.toString())
        && matchesBookingCompletionAllocation({
          totalAmount: commission.booking.totalAmount.toString(),
          commissionAmount: commission.amount.toString(),
          entries: ledgerRows[0]?.entries.map((entry) => ({ accountCode: entry.accountCode, direction: entry.direction, amount: entry.amount.toString() })) ?? [],
        });
      const eligibility = evaluatePayoutEligibility({
        grossAmount: commission.baseAmount.toString(),
        commissionAmount: commission.amount.toString(),
        capturedNetAmount: toDecimalString(capturedNet),
        hasVerifiedDestination: true,
        hasValidCompletionAllocation: validAllocation,
        hasDisputeHold: commission.booking.disputes.length > 0,
        hasPendingRefund: commission.booking.refunds.length > 0,
      });
      if (!eligibility.eligible) return { ok: false as const, error: eligibility.reason ?? "This payable failed payout eligibility checks." };

      const amount = new Prisma.Decimal(eligibility.netAmount);
      const payout = await tx.payout.create({
        data: {
          providerId: commission.providerId,
          agencyId: commission.agencyId,
          payoutAccountId: account.id,
          reviewedById: adminId,
          amount,
          currency: "INR",
          status: "PENDING",
          items: {
            create: {
              bookingId: commission.bookingId,
              grossAmount: commission.baseAmount,
              commissionAmount: commission.amount,
              netAmount: amount,
            },
          },
        },
        select: { id: true },
      });
      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "payout.queued_for_review",
          entityType: "Payout",
          entityId: payout.id,
          metadata: { bookingId: commission.bookingId, bookingReference: commission.booking.reference, commissionId: commission.id, amount: eligibility.netAmount, payoutAccountId: account.id },
        },
      });
      const recipientId = commission.provider?.userId ?? commission.agency?.ownerId;
      if (recipientId) {
        await createInAppNotification(tx, {
          userId: recipientId,
          type: "PAYOUT_UPDATE",
          title: "Your payout is under review",
          body: `Climento has reserved ₹${eligibility.netAmount} for booking ${commission.booking.reference}. This is not a bank transfer; you will be notified when the payout status changes.`,
          link: "/notifications",
        });
      }
      return { ok: true as const, payoutId: payout.id };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, error: "This booking already has a payout reservation." };
    }
    console.error("[payouts] queue reservation failed", error);
    return { ok: false, error: "Payout reservation failed. No transfer was initiated; review the financial records before retrying." };
  }
}
