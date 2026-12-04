import "server-only";

import { Prisma } from "@prisma/client";
import { createInAppNotification } from "@/features/notifications/service";
import { parseRupees } from "@/lib/money";
import { persistBalancedLedgerMovement } from "@/lib/ledger";
import { prisma } from "@/lib/prisma";

type RazorpayPayoutPayload = {
  payload?: {
    payout?: {
      entity?: {
        id?: string;
        status?: string;
        amount?: number;
        currency?: string;
        fund_account_id?: string;
        failure_reason?: string;
        utr?: string | null;
      };
    };
  };
};

const STATUS_BY_EVENT: Record<string, "PROCESSING" | "PAID" | "FAILED" | "ON_HOLD"> = {
  "payout.queued": "PROCESSING",
  "payout.initiated": "PROCESSING",
  "payout.processed": "PAID",
  "payout.failed": "FAILED",
  "payout.reversed": "ON_HOLD",
};

function eventMatchesStatus(eventType: string, gatewayStatus: string | undefined) {
  const expected: Record<string, string[]> = {
    "payout.queued": ["queued"],
    "payout.initiated": ["processing", "initiated"],
    "payout.processed": ["processed"],
    "payout.failed": ["failed", "rejected"],
    "payout.reversed": ["reversed"],
  };
  return Boolean(gatewayStatus && expected[eventType]?.includes(gatewayStatus.toLowerCase()));
}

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
  const nextStatus = STATUS_BY_EVENT[eventType];
  if (!entity?.id || !nextStatus || !eventMatchesStatus(eventType, entity.status)) {
    throw new Error("RazorpayX payout event is missing a valid payout ID or has a mismatched status.");
  }
  if (!Number.isSafeInteger(entity.amount) || (entity.amount ?? 0) <= 0 || entity.currency !== "INR" || !entity.fund_account_id) {
    throw new Error("RazorpayX payout event has an invalid amount, currency or fund account.");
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
        id: true, amount: true, currency: true, status: true, failureReason: true, gatewayUtr: true,
        provider: { select: { userId: true } },
        agency: { select: { ownerId: true } },
        payoutAccount: { select: { gatewayFundAccountId: true } },
      },
    });
    if (!payout) throw new Error("Climento payout reservation disappeared during reconciliation.");
    if (
      payout.currency !== entity.currency
      || parseRupees(payout.amount.toString()) !== BigInt(entity.amount ?? 0)
      || payout.payoutAccount?.gatewayFundAccountId !== entity.fund_account_id
    ) {
      throw new Error("RazorpayX payout amount, currency or destination does not match the reserved Climento payout.");
    }

    const terminal = ["PAID", "FAILED", "ON_HOLD"].includes(payout.status);
    const isDuplicateTerminalEvent =
      (payout.status === "PAID" && nextStatus === "PAID")
      || (payout.status === "FAILED" && nextStatus === "FAILED")
      || (payout.status === "ON_HOLD" && nextStatus === "ON_HOLD");
    if (terminal && isDuplicateTerminalEvent) return;
    // A reversal is a new financial event that may legitimately follow a paid
    // transfer. Keep the payout visible but move it to ON_HOLD for reconciliation.
    const reversalAfterPaid = payout.status === "PAID" && nextStatus === "ON_HOLD";
    if (terminal && !reversalAfterPaid) {
      throw new Error("Conflicting payout event received after a terminal payout state; manual financial review is required.");
    }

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
      // A reversal returns the funds to the gateway clearing balance and
      // restores the amount owed to the service partner.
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
