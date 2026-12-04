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
    failedPayments,
    pendingRefunds,
    pendingPayouts,
    openDisputes,
    openTickets,
    pendingVerifications,
    payouts,
    ledgerTransactions,
    queuedNotificationEmails,
    failedNotificationEmails,
  ] = await Promise.all([
    prisma.customer.count(),
    prisma.provider.count(),
    prisma.agency.count(),
    prisma.booking.count(),
    prisma.booking.count({ where: { status: "PENDING" } }),
    prisma.booking.count({ where: { status: "COMPLETED" } }),
    prisma.payment.count(),
    prisma.payment.count({ where: { status: { in: ["CAPTURED", "PARTIALLY_REFUNDED"] } } }),
    prisma.payment.count({ where: { status: "FAILED" } }),
    prisma.refund.count({ where: { status: { in: ["PENDING", "PROCESSING"] } } }),
    prisma.payout.count({ where: { status: { in: ["PENDING", "PROCESSING", "ON_HOLD"] } } }),
    prisma.dispute.count({ where: { status: { in: ["OPEN", "UNDER_REVIEW"] } } }),
    prisma.supportTicket.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }),
    prisma.verificationRequest.count({ where: { status: "PENDING" } }),
    prisma.payout.count(),
    prisma.ledgerTransaction.count(),
    prisma.notificationDelivery.count({ where: { channel: "EMAIL", status: { in: ["QUEUED", "PROCESSING"] } } }),
    prisma.notificationDelivery.count({ where: { channel: "EMAIL", status: "FAILED" } }),
  ]);

  return {
    marketplace: { customers, providers, agencies },
    bookings: { total: bookings, pending: pendingBookings, completed: completedBookings },
    payments: { total: payments, captured: capturedPayments, failed: failedPayments },
    operations: { openDisputes, openTickets, pendingVerifications },
    finance: { payouts, ledgerTransactions, pendingRefunds, pendingPayouts },
    notifications: { queuedEmailDeliveries: queuedNotificationEmails, failedEmailDeliveries: failedNotificationEmails },
  };
}
