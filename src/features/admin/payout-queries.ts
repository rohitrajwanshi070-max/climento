import "server-only";

import { evaluatePayoutEligibility, matchesBookingCompletionAllocation } from "@/lib/payout-eligibility";
import { parseRupees, toDecimalString } from "@/lib/money";
import { prisma } from "@/lib/prisma";

/**
 * Payout operations view. Eligible items can be reserved for review and
 * explicitly initiated by an authorized administrator.
 */
export async function getAdminPayoutOverview() {
  const [commissions, pendingPayoutAccounts, payouts] = await Promise.all([
    prisma.commission.findMany({
      where: {
        status: "ACCRUED",
        booking: {
          status: "COMPLETED",
          payoutItem: null,
        },
      },
      orderBy: { createdAt: "asc" },
      take: 200,
      select: {
        id: true,
        rate: true,
        baseAmount: true,
        amount: true,
        createdAt: true,
        provider: {
          select: {
            id: true,
            displayName: true,
            user: { select: { name: true, email: true } },
            payoutAccounts: {
              where: { verifiedAt: { not: null } },
              orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
              take: 3,
              select: { label: true, maskedDestination: true, verifiedAt: true, isDefault: true, gatewayFundAccountId: true },
            },
          },
        },
        agency: {
          select: {
            id: true,
            name: true,
            owner: { select: { name: true, email: true } },
            payoutAccounts: {
              where: { verifiedAt: { not: null } },
              orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
              take: 3,
              select: { label: true, maskedDestination: true, verifiedAt: true, isDefault: true, gatewayFundAccountId: true },
            },
          },
        },
        booking: {
          select: {
            id: true,
            reference: true,
            totalAmount: true,
            payments: {
              where: { status: { in: ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"] } },
              select: { amount: true, amountRefunded: true },
            },
            disputes: { where: { OR: [{ status: { in: ["OPEN", "UNDER_REVIEW"] } }, { status: "RESOLVED_FOR_CUSTOMER", financialReconciledAt: null }] }, select: { id: true } },
            refunds: { where: { status: { in: ["PENDING", "PROCESSING"] } }, select: { id: true } },
          },
        },
      },
    }),
    prisma.payoutAccount.findMany({
      where: { verifiedAt: null, gatewayFundAccountId: { not: null } },
      orderBy: { createdAt: "asc" },
      take: 100,
      select: {
        id: true, label: true, accountHolderName: true, maskedDestination: true, ifsc: true, gatewayFundAccountId: true, gatewayContactId: true, createdAt: true,
        provider: { select: { displayName: true, user: { select: { name: true, email: true } } } },
        agency: { select: { name: true, owner: { select: { name: true, email: true } } } },
      },
    }),
    prisma.payout.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        amount: true,
        currency: true,
        status: true,
        gatewayPayoutId: true,
        gatewayUtr: true,
        scheduledFor: true,
        processedAt: true,
        failureReason: true,
        createdAt: true,
        provider: { select: { displayName: true } },
        agency: { select: { name: true } },
        payoutAccount: { select: { label: true, maskedDestination: true, verifiedAt: true, gatewayFundAccountId: true } },
        _count: { select: { items: true } },
      },
    }),
  ]);

  // A completed booking is not payout-ready merely because its commission
  // row exists. Verify the exact double-entry allocation that created the
  // partner payable, and fail closed on missing or duplicate source records.
  const bookingIds = commissions.map((commission) => commission.booking.id);
  const completionLedger = bookingIds.length
    ? await prisma.ledgerTransaction.findMany({
        where: { sourceType: "BOOKING_COMPLETION", sourceId: { in: bookingIds } },
        select: {
          sourceId: true,
          entries: { select: { accountCode: true, direction: true, amount: true } },
        },
      })
    : [];
  const ledgerByBooking = new Map<string, Array<Array<{ accountCode: string; direction: "DEBIT" | "CREDIT"; amount: string }>>>();
  for (const transaction of completionLedger) {
    const rows = ledgerByBooking.get(transaction.sourceId) ?? [];
    rows.push(transaction.entries.map((entry) => ({
      accountCode: entry.accountCode,
      direction: entry.direction,
      amount: entry.amount.toString(),
    })));
    ledgerByBooking.set(transaction.sourceId, rows);
  }

  const eligible = commissions.map((commission) => {
    const capturedNet = commission.booking.payments.reduce(
      (total, payment) => total + parseRupees(payment.amount.toString()) - parseRupees(payment.amountRefunded.toString()),
      0n,
    );
    const accounts = commission.provider?.payoutAccounts ?? commission.agency?.payoutAccounts ?? [];
    const completionRows = ledgerByBooking.get(commission.booking.id) ?? [];
    const hasValidCompletionAllocation = completionRows.length === 1
      && parseRupees(commission.baseAmount.toString()) === parseRupees(commission.booking.totalAmount.toString())
      && matchesBookingCompletionAllocation({
        totalAmount: commission.booking.totalAmount.toString(),
        commissionAmount: commission.amount.toString(),
        entries: completionRows[0] ?? [],
      });
    const eligibility = evaluatePayoutEligibility({
      grossAmount: commission.baseAmount.toString(),
      commissionAmount: commission.amount.toString(),
      capturedNetAmount: toDecimalString(capturedNet),
      hasVerifiedDestination: accounts.length > 0,
      hasValidCompletionAllocation,
      hasDisputeHold: commission.booking.disputes.length > 0,
      hasPendingRefund: commission.booking.refunds.length > 0,
    });
    const partnerType: "PROVIDER" | "AGENCY" = commission.provider ? "PROVIDER" : "AGENCY";
    return {
      id: commission.id,
      bookingId: commission.booking.id,
      reference: commission.booking.reference,
      partnerId: commission.provider?.id ?? commission.agency?.id ?? "",
      partnerName: commission.provider?.displayName ?? commission.agency?.name ?? "Professional",
      partnerContact: commission.provider?.user ?? commission.agency?.owner ?? null,
      partnerType,
      rate: commission.rate.toString(),
      grossAmount: commission.baseAmount.toString(),
      commissionAmount: commission.amount.toString(),
      capturedNetAmount: toDecimalString(capturedNet),
      netAmount: eligibility.netAmount,
      eligible: eligibility.eligible,
      reason: eligibility.reason,
      hasValidCompletionAllocation,
      payoutDestinations: accounts.map((account) => ({
        label: account.label,
        maskedDestination: account.maskedDestination,
        isDefault: account.isDefault,
        verifiedAt: account.verifiedAt,
      })),
      canQueuePayout: eligibility.eligible && accounts.some((account) => Boolean(account.gatewayFundAccountId)),
      createdAt: commission.createdAt,
    };
  });

  const partnerGroups = new Map<string, {
    partnerId: string; partnerType: "PROVIDER" | "AGENCY"; partnerName: string;
    bookingCount: number; readyCount: number; heldCount: number;
    readyAmount: bigint; heldAmount: bigint;
  }>();
  for (const item of eligible) {
    const key = item.partnerType + ":" + item.partnerId;
    const group = partnerGroups.get(key) ?? {
      partnerId: item.partnerId, partnerType: item.partnerType, partnerName: item.partnerName,
      bookingCount: 0, readyCount: 0, heldCount: 0, readyAmount: 0n, heldAmount: 0n,
    };
    group.bookingCount += 1;
    if (item.eligible) {
      group.readyCount += 1;
      group.readyAmount += parseRupees(item.netAmount);
    } else {
      group.heldCount += 1;
      group.heldAmount += parseRupees(item.netAmount);
    }
    partnerGroups.set(key, group);
  }

  const partnerBalances = [...partnerGroups.values()]
    .map((group) => ({
      ...group,
      readyAmount: toDecimalString(group.readyAmount),
      heldAmount: toDecimalString(group.heldAmount),
    }))
    .sort((a, b) => {
      const readyDifference = parseRupees(b.readyAmount) - parseRupees(a.readyAmount);
      if (readyDifference !== 0n) return readyDifference > 0n ? 1 : -1;
      const heldDifference = parseRupees(b.heldAmount) - parseRupees(a.heldAmount);
      return heldDifference === 0n ? a.partnerName.localeCompare(b.partnerName) : heldDifference > 0n ? 1 : -1;
    });

  return {
    summary: {
      accruedCount: eligible.length,
      readyCount: eligible.filter((item) => item.eligible).length,
      needsReviewCount: eligible.filter((item) => !item.eligible).length,
      readyAmount: toDecimalString(eligible.filter((item) => item.eligible).reduce((sum, item) => sum + parseRupees(item.netAmount), 0n)),
      accruedAmount: toDecimalString(eligible.reduce((sum, item) => sum + parseRupees(item.netAmount), 0n)),
    },
    partnerBalances,
    pendingPayoutAccounts: pendingPayoutAccounts.map((account) => ({
      ...account,
      partnerName: account.provider?.displayName ?? account.agency?.name ?? "Unknown partner",
      partnerContact: account.provider?.user ?? account.agency?.owner ?? null,
      partnerType: account.provider ? "PROVIDER" as const : "AGENCY" as const,
    })),
    eligible,
    payouts: payouts.map((payout) => ({
      ...payout,
      amount: payout.amount.toString(),
      partnerName: payout.provider?.displayName ?? payout.agency?.name ?? "Unknown partner",
      destination: payout.payoutAccount?.maskedDestination ?? payout.payoutAccount?.label ?? "Not assigned",
      itemCount: payout._count.items,
      canInitiate: ["PENDING", "PROCESSING"].includes(payout.status) && !payout.gatewayPayoutId && Boolean(payout.payoutAccount?.verifiedAt && payout.payoutAccount.gatewayFundAccountId),
      canRetry: payout.status === "FAILED" && Boolean(payout.gatewayPayoutId) && payout._count.items > 0 && Boolean(payout.payoutAccount?.verifiedAt && payout.payoutAccount.gatewayFundAccountId),
    })),
  };
}
