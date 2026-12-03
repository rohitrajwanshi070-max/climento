import "server-only";

import { Prisma } from "@prisma/client";
import { createInAppNotification } from "@/features/notifications/service";
import { requireEnv } from "@/lib/env";
import { parseRupees } from "@/lib/money";
import { persistBalancedLedgerMovement } from "@/lib/ledger";
import { prisma } from "@/lib/prisma";
import { createRazorpayXPayout } from "@/lib/payments/razorpay";

type TransferResult = { ok: true; status: string } | { ok: false; error: string };

type RetryResult = { ok: true; payoutId: string } | { ok: false; error: string };

/**
 * Create a fresh two-person-approved payout reservation after a gateway-confirmed
 * failure. Booking allocations move intact; the failed gateway attempt remains
 * in history and its idempotency key is never reused.
 */
export async function requeueFailedPartnerPayout(adminId: string, failedPayoutId: string): Promise<RetryResult> {
  try {
    return await prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Payout" WHERE "id" = ${failedPayoutId} FOR UPDATE`);
      const failed = await tx.payout.findUnique({
        where: { id: failedPayoutId },
        select: {
          id: true, providerId: true, agencyId: true, payoutAccountId: true, amount: true,
          currency: true, status: true, gatewayPayoutId: true, items: {
            orderBy: { bookingId: "asc" },
            select: { id: true, bookingId: true, grossAmount: true, commissionAmount: true, netAmount: true },
          },
          payoutAccount: { select: { verifiedAt: true, gatewayFundAccountId: true, providerId: true, agencyId: true } },
          provider: { select: { userId: true } },
          agency: { select: { ownerId: true } },
        },
      });
      if (!failed || failed.status !== "FAILED" || !failed.gatewayPayoutId || failed.items.length === 0) {
        return { ok: false as const, error: "Only a gateway-confirmed failed payout with booking allocations can be requeued." };
      }
      if (failed.currency !== "INR" || !failed.payoutAccount?.verifiedAt || !failed.payoutAccount.gatewayFundAccountId) {
        return { ok: false as const, error: "The original payout destination is no longer verified. Review the bank destination before retrying." };
      }
      const ownerMatches = failed.providerId
        ? failed.payoutAccount.providerId === failed.providerId && !failed.payoutAccount.agencyId && !failed.agencyId
        : Boolean(failed.agencyId) && failed.payoutAccount.agencyId === failed.agencyId && !failed.payoutAccount.providerId;
      if (!ownerMatches) return { ok: false as const, error: "Payout destination ownership changed. Manual financial review is required." };

      const allocated = failed.items.reduce((sum, item) => sum + parseRupees(item.netAmount.toString()), 0n);
      if (allocated <= 0n || allocated !== parseRupees(failed.amount.toString())) {
        return { ok: false as const, error: "Failed payout allocations do not equal the reserved amount. Manual reconciliation is required." };
      }
      const financialMovements = await tx.ledgerTransaction.count({
        where: { sourceId: failed.id, sourceType: { in: ["PAYOUT_PROCESSED", "PAYOUT_REVERSED"] } },
      });
      if (financialMovements !== 0) {
        return { ok: false as const, error: "A payout ledger movement already exists. This payout cannot be retried automatically." };
      }

      const replacement = await tx.payout.create({
        data: {
          providerId: failed.providerId,
          agencyId: failed.agencyId,
          payoutAccountId: failed.payoutAccountId,
          amount: failed.amount,
          currency: failed.currency,
          status: "PENDING",
          reviewedById: adminId,
        },
        select: { id: true },
      });
      const moved = await tx.payoutItem.updateMany({
        where: { payoutId: failed.id },
        data: { payoutId: replacement.id },
      });
      if (moved.count !== failed.items.length) {
        throw new Error("Payout booking allocations changed during retry reservation.");
      }

      const recipientId = failed.provider?.userId ?? failed.agency?.ownerId;
      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "payout.failed_attempt_requeued",
          entityType: "Payout",
          entityId: replacement.id,
          metadata: {
            previousPayoutId: failed.id,
            previousGatewayPayoutId: failed.gatewayPayoutId,
            bookingCount: failed.items.length,
            amount: failed.amount.toString(),
            requiresSecondAdmin: true,
          },
        },
      });
      if (recipientId) {
        await createInAppNotification(tx, {
          userId: recipientId,
          type: "PAYOUT_UPDATE",
          title: "Failed payout queued for a new attempt",
          body: "The previous bank transfer failed. Climento has created a fresh payout review; a different administrator must approve the next transfer.",
          link: "/notifications",
        });
      }
      return { ok: true as const, payoutId: replacement.id };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    console.error("[payouts] failed payout requeue failed", error);
    return { ok: false, error: "The failed payout could not be requeued. No new gateway transfer was initiated." };
  }
}


/**
 * Initiates a reserved partner payout using a stable gateway idempotency key.
 * The database reservation is committed before the network call; uncertain
 * network outcomes remain PROCESSING and can only be retried with the same key.
 */
export async function initiatePartnerPayout(adminId: string, payoutId: string): Promise<TransferResult> {
  try {
    requireEnv("RAZORPAYX_ACCOUNT_NUMBER");
    const reservation = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Payout" WHERE "id" = ${payoutId} FOR UPDATE`);
      const payout = await tx.payout.findUnique({
        where: { id: payoutId },
        select: {
          id: true, providerId: true, agencyId: true, amount: true, currency: true, status: true, gatewayPayoutId: true, reviewedById: true,
          payoutAccount: { select: { id: true, providerId: true, agencyId: true, gatewayFundAccountId: true, verifiedAt: true } },
          items: {
            orderBy: { bookingId: "asc" },
            select: {
              bookingId: true, netAmount: true,
              booking: {
                select: {
                  id: true, status: true,
                  disputes: { where: { OR: [{ status: { in: ["OPEN", "UNDER_REVIEW"] } }, { status: "RESOLVED_FOR_CUSTOMER", financialReconciledAt: null }] }, select: { id: true } },
                  refunds: { where: { status: { in: ["PENDING", "PROCESSING"] } }, select: { id: true } },
                },
              },
            },
          },
          provider: { select: { userId: true } },
          agency: { select: { ownerId: true } },
        },
      });
      if (!payout) throw new Error("Payout reservation not found.");
      if (payout.gatewayPayoutId) return { alreadySent: true as const, status: payout.status };
      if (!payout.reviewedById || payout.reviewedById === adminId) {
        throw new Error("A second authorized administrator must initiate this payout. The administrator who queued it cannot approve their own transfer.");
      }
      if (!["PENDING", "PROCESSING"].includes(payout.status)) {
        throw new Error("Only pending payout reservations can be initiated or safely retried.");
      }
      if (!payout.payoutAccount?.verifiedAt || !payout.payoutAccount.gatewayFundAccountId) {
        throw new Error("A verified RazorpayX fund account is required.");
      }
      const destinationOwnerMatches = payout.providerId
        ? payout.payoutAccount.providerId === payout.providerId && !payout.payoutAccount.agencyId && !payout.agencyId
        : Boolean(payout.agencyId) && payout.payoutAccount.agencyId === payout.agencyId && !payout.payoutAccount.providerId;
      if (!destinationOwnerMatches) {
        throw new Error("The payout destination does not belong to this payout recipient. Manual financial review is required.");
      }
      if (payout.currency !== "INR" || payout.items.length === 0) {
        throw new Error("Payout currency or booking allocation is invalid.");
      }

      for (const item of payout.items) {
        await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Booking" WHERE "id" = ${item.bookingId} FOR UPDATE`);
      }
      const freshItems = await tx.payoutItem.findMany({
        where: { payoutId: payout.id },
        select: {
          grossAmount: true,
          commissionAmount: true,
          netAmount: true,
          booking: {
            select: {
              status: true, totalAmount: true, commissionAmount: true, providerId: true, agencyId: true,
              commission: { select: { status: true, baseAmount: true, amount: true, providerId: true, agencyId: true } },
              payments: { where: { status: { in: ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"] } }, select: { amount: true, amountRefunded: true } },
              disputes: {
                where: {
                  OR: [
                    { status: { in: ["OPEN", "UNDER_REVIEW"] } },
                    { status: "RESOLVED_FOR_CUSTOMER", financialReconciledAt: null },
                  ],
                },
                select: { id: true },
              },
              refunds: { where: { status: { in: ["PENDING", "PROCESSING"] } }, select: { id: true } },
            },
          },
        },
      });
      const allocatedTotal = freshItems.reduce((sum, item) => sum + parseRupees(item.netAmount.toString()), 0n);
      if (allocatedTotal !== parseRupees(payout.amount.toString())) {
        throw new Error("Payout total does not match its booking-level allocations. Manual financial review is required.");
      }
      const allocationMismatch = freshItems.some((item) => {
        const gross = parseRupees(item.grossAmount.toString());
        const commission = parseRupees(item.commissionAmount.toString());
        const net = parseRupees(item.netAmount.toString());
        const capturedNet = item.booking.payments.reduce((sum, payment) => sum + parseRupees(payment.amount.toString()) - parseRupees(payment.amountRefunded.toString()), 0n);
        const source = item.booking.commission;
        const ownerMatches = payout.providerId
          ? item.booking.providerId === payout.providerId && source?.providerId === payout.providerId && !payout.agencyId && !source?.agencyId
          : Boolean(payout.agencyId) && item.booking.agencyId === payout.agencyId && source?.agencyId === payout.agencyId && !source?.providerId && !item.booking.providerId;
        return gross <= 0n || commission < 0n || commission > gross || net !== gross - commission
          || gross !== parseRupees(item.booking.totalAmount.toString())
          || commission !== parseRupees(item.booking.commissionAmount.toString())
          || capturedNet !== gross || source?.status !== "ACCRUED"
          || parseRupees(source.baseAmount.toString()) !== gross
          || parseRupees(source.amount.toString()) !== commission || !ownerMatches;
      });
      if (allocationMismatch) {
        throw new Error("A booking payment, commission or partner allocation changed after payout reservation. Manual financial reconciliation is required.");
      }
      if (freshItems.some((item) => item.booking.status !== "COMPLETED" || item.booking.disputes.length || item.booking.refunds.length)) {
        throw new Error("A booking is no longer payout-eligible because it is incomplete, disputed or has a pending refund.");
      }

      const amountPaise = parseRupees(payout.amount.toString());
      if (amountPaise <= 0n || amountPaise > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw new Error("Payout amount exceeds the safe integer range supported by the gateway. Manual financial review is required.");
      }

      const reserved = await tx.payout.updateMany({
        where: { id: payout.id, status: { in: ["PENDING", "PROCESSING"] }, gatewayPayoutId: null },
        data: { status: "PROCESSING", failureReason: null },
      });
      if (reserved.count !== 1) {
        throw new Error("Payout reservation changed before transfer. No gateway request was sent.");
      }
      return {
        alreadySent: false as const,
        id: payout.id,
        amountPaise: Number(amountPaise),
        fundAccountId: payout.payoutAccount.gatewayFundAccountId,
        recipientId: payout.provider?.userId ?? payout.agency?.ownerId ?? null,
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });

    if (reservation.alreadySent) {
      return { ok: true, status: reservation.status };
    }

    const gateway = await createRazorpayXPayout({
      idempotencyKey: reservation.id,
      fundAccountId: reservation.fundAccountId,
      amountPaise: reservation.amountPaise,
      referenceId: "CLM-" + reservation.id,
    });
    const responseStatus = gateway.status.toLowerCase();
    const status = responseStatus === "processed"
      ? "PAID" as const
      : responseStatus === "failed" || responseStatus === "rejected"
        ? "FAILED" as const
        : ["queued", "processing", "pending", "initiated"].includes(responseStatus)
          ? "PROCESSING" as const
          : null;

    if (
      !gateway.id
      || gateway.amount !== reservation.amountPaise
      || gateway.currency !== "INR"
      || gateway.fund_account_id !== reservation.fundAccountId
      || !status
    ) {
      await prisma.$transaction(async (tx) => {
        const held = await tx.payout.updateMany({
          where: { id: reservation.id, status: "PROCESSING", gatewayPayoutId: null },
          data: {
            gatewayPayoutId: gateway.id || null,
            status: "ON_HOLD",
            failureReason: "RazorpayX returned a payout response that failed identity, amount, destination or status validation. Manual reconciliation is required.",
          },
        });
        if (held.count === 1) {
          if (reservation.recipientId) {
            await createInAppNotification(tx, {
              userId: reservation.recipientId,
              type: "PAYOUT_UPDATE",
              title: "Payout requires manual review",
              body: "RazorpayX returned details that did not match the reserved payout. Climento has placed the transfer on hold and will reconcile it before taking further action.",
              link: "/notifications",
            });
          }
          await tx.auditLog.create({
            data: {
              actorId: adminId,
              action: "payout.gateway_response_mismatch",
              entityType: "Payout",
              entityId: reservation.id,
              metadata: { gatewayPayoutId: gateway.id ?? null, gatewayStatus: gateway.status ?? null },
            },
          });
        }
      });
      return { ok: false, error: "RazorpayX response did not match the reserved payout. The payout is on hold for manual reconciliation." };
    }

    await prisma.$transaction(async (tx) => {
      const changed = await tx.payout.updateMany({
        where: { id: reservation.id, gatewayPayoutId: null, status: "PROCESSING" },
        data: {
          gatewayPayoutId: gateway.id,
          gatewayUtr: gateway.utr?.slice(0, 64) ?? undefined,
          status,
          processedAt: status === "PAID" ? new Date() : null,
          failureReason: status === "FAILED" ? (gateway.failure_reason?.slice(0, 500) || "RazorpayX reported payout failure.") : null,
        },
      });
      if (changed.count !== 1) {
        const current = await tx.payout.findUnique({ where: { id: reservation.id }, select: { gatewayPayoutId: true } });
        if (current?.gatewayPayoutId !== gateway.id) throw new Error("Payout changed while the gateway response was being saved.");
      }
      if (status === "PAID" && changed.count === 1) {
        await persistBalancedLedgerMovement(tx, {
          sourceType: "PAYOUT_PROCESSED",
          sourceId: reservation.id,
          description: "Partner payout confirmed by RazorpayX",
          amount: BigInt(reservation.amountPaise),
          debitAccount: "SERVICE_PARTNER_PAYABLE",
          creditAccount: "RAZORPAY_CLEARING",
        });
      }
      await tx.auditLog.create({
        data: {
          actorId: adminId,
          action: "payout.gateway_initiated",
          entityType: "Payout",
          entityId: reservation.id,
          metadata: { gatewayPayoutId: gateway.id, status, amountPaise: reservation.amountPaise },
        },
      });
      if (reservation.recipientId && (status === "PAID" || status === "FAILED")) {
        await createInAppNotification(tx, {
          userId: reservation.recipientId,
          type: "PAYOUT_UPDATE",
          title: status === "PAID" ? "Payout completed" : "Payout failed",
          body: status === "PAID"
            ? "RazorpayX confirmed your Climento payout. Check your bank account for the credit."
            : "RazorpayX reported that your payout could not be completed. Climento will review the failure before another attempt.",
          link: "/notifications",
        });
      }
    });

    return { ok: true, status };
  } catch (error) {
    console.error("[payouts] gateway initiation failed", error);
    return {
      ok: false,
      error: error instanceof Error
        ? error.message.includes("RAZORPAYX_ACCOUNT_NUMBER") || error.message.includes("RAZORPAY_KEY")
          ? "RazorpayX settlement credentials are not configured. No transfer was initiated."
          : "RazorpayX did not provide a confirmed result. The payout remains reserved; retrying uses the same idempotency key. Check the RazorpayX dashboard before manual intervention."
        : "Payout initiation failed. The reservation remains available for safe reconciliation.",
    };
  }
}
