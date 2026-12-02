import "server-only";

import { prisma } from "@/lib/prisma";

/**
 * Operational snapshot for administrators. Counts are intentionally derived
 * from persisted records; this page does not mutate financial state.
 */
export async function getAdminOperationsMetrics() {
  const [
    customers,
    providers,
    agencies,
    bookings,
    pendingBookings,
    completedBookings,
    payments,
    capturedPayments,
    openDisputes,
    openTickets,
    reviews,
    pendingVerifications,
    payouts,
    ledgerTransactions,
  ] = await Promise.all([
    prisma.customer.count(),
    prisma.provider.count(),
    prisma.agency.count(),
    prisma.booking.count(),
    prisma.booking.count({ where: { status: "REQUESTED" } }),
    prisma.booking.count({ where: { status: "COMPLETED" } }),
    prisma.payment.count(),
    prisma.payment.count({ where: { status: { in: ["CAPTURED", "PARTIALLY_REFUNDED"] } } }),
    prisma.dispute.count({ where: { status: { in: ["OPEN", "UNDER_REVIEW"] } } }),
    prisma.supportTicket.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }),
    prisma.review.count(),
    prisma.verificationRequest.count({ where: { status: "PENDING" } }),
    prisma.payout.count(),
    prisma.ledgerTransaction.count(),
  ]);

  return {
    marketplace: { customers, providers, agencies },
    bookings: { total: bookings, pending: pendingBookings, completed: completedBookings },
    payments: { total: payments, captured: capturedPayments },
    operations: { openDisputes, openTickets, pendingVerifications },
    finance: { payouts, ledgerTransactions },
  };
}
