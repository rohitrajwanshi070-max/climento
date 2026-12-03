import "server-only";

import { parseRupees, toDecimalString } from "@/lib/money";
import { prisma } from "@/lib/prisma";

/** Read-only financial summary for the signed-in professional. No payout action is exposed here. */
export async function getProviderEarnings(userId: string) {
  const provider = await prisma.provider.findUnique({
    where: { userId },
    select: { id: true },
  });
  if (!provider) return null;

  const [lifetime, accrued, paidOut, commissions, payouts] = await Promise.all([
    prisma.commission.aggregate({
      where: { providerId: provider.id, status: { in: ["ACCRUED", "SETTLED"] } },
      _sum: { baseAmount: true, amount: true },
      _count: { _all: true },
    }),
    prisma.commission.aggregate({
      where: { providerId: provider.id, status: "ACCRUED" },
      _sum: { baseAmount: true, amount: true },
      _count: { _all: true },
    }),
    prisma.payoutItem.aggregate({
      where: { payout: { providerId: provider.id, status: "PAID" } },
      _sum: { netAmount: true },
    }),
    prisma.commission.findMany({
      where: { providerId: provider.id, status: { in: ["ACCRUED", "SETTLED"] } },
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        rate: true,
        baseAmount: true,
        amount: true,
        status: true,
        createdAt: true,
        booking: {
          select: {
            reference: true,
            startAt: true,
            payoutItem: { select: { payout: { select: { status: true, processedAt: true } } } },
          },
        },
      },
    }),
    prisma.payout.findMany({
      where: { providerId: provider.id },
      orderBy: { createdAt: "desc" },
      take: 10,
      select: {
        id: true,
        amount: true,
        status: true,
        createdAt: true,
        processedAt: true,
        failureReason: true,
        gatewayPayoutId: true,
        gatewayUtr: true,
        payoutAccount: { select: { maskedDestination: true, label: true } },
      },
    }),
  ]);

  const net = (base: { toString(): string } | null, commission: { toString(): string } | null) =>
    toDecimalString(parseRupees(base?.toString() ?? "0") - parseRupees(commission?.toString() ?? "0"));

  return {
    lifetime: {
      gross: lifetime._sum.baseAmount?.toString() ?? "0.00",
      commission: lifetime._sum.amount?.toString() ?? "0.00",
      net: net(lifetime._sum.baseAmount, lifetime._sum.amount),
      bookings: lifetime._count._all,
    },
    accrued: {
      gross: accrued._sum.baseAmount?.toString() ?? "0.00",
      commission: accrued._sum.amount?.toString() ?? "0.00",
      net: net(accrued._sum.baseAmount, accrued._sum.amount),
      bookings: accrued._count._all,
    },
    paidOut: paidOut._sum.netAmount?.toString() ?? "0.00",
    commissions: commissions.map((commission) => ({
      id: commission.id,
      reference: commission.booking.reference,
      eventDate: commission.booking.startAt,
      rate: commission.rate.toString(),
      gross: commission.baseAmount.toString(),
      commission: commission.amount.toString(),
      net: net(commission.baseAmount, commission.amount),
      status: commission.status,
      payoutStatus: commission.booking.payoutItem?.payout.status ?? null,
      paidAt: commission.booking.payoutItem?.payout.processedAt ?? null,
      createdAt: commission.createdAt,
    })),
    payouts: payouts.map((payout) => ({
      id: payout.id,
      amount: payout.amount.toString(),
      status: payout.status,
      createdAt: payout.createdAt,
      processedAt: payout.processedAt,
      failureReason: payout.failureReason,
      gatewayPayoutId: payout.gatewayPayoutId,
      gatewayUtr: payout.gatewayUtr,
      destination: payout.payoutAccount?.maskedDestination ?? payout.payoutAccount?.label ?? null,
    })),
  };
}
