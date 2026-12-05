import "server-only";

import { Prisma } from "@prisma/client";
import { createInAppNotification } from "@/features/notifications/service";
import { parseRupees } from "@/lib/money";
import { persistBalancedLedgerMovement } from "@/lib/ledger";
import { prisma } from "@/lib/prisma";
import {
  isValidRazorpayPayoutEntity,
  matchesRazorpayPayoutReservation,
  resolveRazorpayPayoutTransition,
  type RazorpayPayoutEntity,
} from "@/lib/payout-webhook";

type RazorpayPayoutPayload = {
  payload?: {
    payout?: {
      entity?: RazorpayPayoutEntity;
    };
  };
};

/**
 * Reconcile signed RazorpayX payout events against a previously reserved Climento
 * payout. No event can create a payout or change the amount/destination.
 */
export async function reconcileRazorpayPayoutWebhook(
  eventId: string,
  eventType: string,
  payload: RazorpayPayoutPayload,
) {
  const entity = payload.payload?.payout?.entity;
  if (!isValidRazorpayPayoutEntity(entity)) {
    throw new Error("RazorpayX payout event has an invalid payout identity, amount, currency or fund account.");
  }

  await prisma.$transaction(async (tx) => {
    const initial = await tx.payout.findFirst({
      where: { gatewayPayoutId: entity.id },
      select: { id: true },
    });
    if (!initial) throw new Error("RazorpayX payout is not linked to a Climento payout reservation.");
    await tx.$queryRaw(Prisma.sql`SELECT "id" FROM "Payout" WHERE "id" = ${initial.id} FOR UPDATE`);

    const payout = await tx.payout.findUnique({
      where: { id: initial.id },
      select: {
        id: true, amount: true, currency: true, status: true,
        provider: { select: { userId: true } },
        agency: { select: { ownerId: true } },
        payoutAccount: { select: { gatewayFundAccountId: true } },
      },
    });
    if (!payout) throw new Error("Climento payout reservation disappeared during reconciliation.");

    if (!matchesRazorpayPayoutReservation({
      gatewayAmountPaise: entity.amount,
      gatewayCurrency: entity.currency,
      gatewayFundAccountId: entity.fund_account_id,
      reservedAmountPaise: parseRupees(payout.amount.toString()),
      reservedCurrency: payout.currency,
      reservedFundAccountId: payout.payoutAccount?.gatewayFundAccountId,
    })) {
      throw new Error("RazorpayX payout amount, currency or destination does not match the reserved Climento payout.");
    }

    const transition = resolveRazorpayPayoutTransition({
      eventType,
      gatewayStatus: entity.status,
      currentStatus: payout.status as "PENDING" | "PROCESSING" | "PAID" | "FAILED" | "ON_HOLD",
    });
    if (!transition) {
      throw new Error("Conflicting or out-of-order RazorpayX payout event; manual financial review is required.");
    }
    if (transition.duplicate) return;
    const { nextStatus, reversalAfterPaid } = transition;

    const changed = await tx.payout.updateMany({
      where: { id: payout.id, status: reversalAfterPaid ? "PAID" : { in: ["PENDING", "PROCESSING"] } },
      data: {
        status: nextStatus,
        ...(entity.utr ? { gatewayUtr: entity.utr.slice(0, 64) } : {}),
        processedAt: nextStatus === "PAID" ? new Date() : null,
        failureReason: nextStatus === "FAILED" || nextStatus === "ON_HOLD"
          ? (entity.failure_reason?.slice(0, 500) || (nextStatus === "ON_HOLD" ? "Gateway reported a payout reversal. Manual reconciliation is required." : "Gateway reported payout failure."))
          : null,
      },
    });
    if (changed.count !== 1) throw new Error("Payout state changed while the gateway event was being reconciled.");

    if (nextStatus === "PAID") {
      await persistBalancedLedgerMovement(tx, {
        sourceType: "PAYOUT_PROCESSED",
        sourceId: payout.id,
        description: "Partner payout confirmed by RazorpayX webhook",
        amount: parseRupees(payout.amount.toString()),
        debitAccount: "SERVICE_PARTNER_PAYABLE",
        creditAccount: "RAZORPAY_CLEARING",
      });
    } else if (reversalAfterPaid) {
      await persistBalancedLedgerMovement(tx, {
        sourceType: "PAYOUT_REVERSED",
        sourceId: payout.id,
        description: "RazorpayX reversed a previously confirmed partner payout",
        amount: parseRupees(payout.amount.toString()),
        debitAccount: "RAZORPAY_CLEARING",
        creditAccount: "SERVICE_PARTNER_PAYABLE",
      });
    }

    const recipientId = payout.provider?.userId ?? payout.agency?.ownerId;
    const title = nextStatus === "PAID"
      ? "Payout completed"
      : nextStatus === "FAILED"
        ? "Payout failed"
        : nextStatus === "ON_HOLD"
          ? "Payout reversed — review required"
          : "Payout processing";
    const body = nextStatus === "PAID"
      ? "RazorpayX confirmed your Climento payout. Check your bank account for the credit."
      : nextStatus === "FAILED"
        ? "RazorpayX could not complete your payout. Climento will review the failure before another attempt."
        : nextStatus === "ON_HOLD"
          ? "RazorpayX reported that this payout was reversed. The amount is on hold until Climento completes reconciliation."
          : "RazorpayX has accepted your payout and it is being processed.";
    if (recipientId) {
      await createInAppNotification(tx, {
        userId: recipientId,
        type: "PAYOUT_UPDATE",
        title,
        body,
        link: "/notifications",
      });
    }

    await tx.auditLog.create({
      data: {
        actorId: null,
        action: "payout.gateway_reconciled",
        entityType: "Payout",
        entityId: payout.id,
        metadata: {
          gatewayPayoutId: entity.id,
          gatewayEventId: eventId,
          eventType,
          previousStatus: payout.status,
          nextStatus,
          amount: payout.amount.toString(),
          utr: entity.utr ?? null,
        },
      },
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
