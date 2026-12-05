import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { AdminPaymentOverview } from "@/components/dashboard/admin-payment-overview";
import { getAdminPaymentOverview, getAdminPaymentWebhookOverview, getAdminPaymentWebhookHistory, getAdminPaymentLedgerReconciliation, getAdminLedgerIntegrityOverview, getAdminRefundExceptionOverview } from "@/features/payments/service";
import { requireRole } from "@/lib/auth/guards";

export default async function AdminPaymentsPage() {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const [payments, webhookEvents, webhookHistory, refundExceptions, reconciliation, ledgerIntegrity] = await Promise.all([getAdminPaymentOverview(), getAdminPaymentWebhookOverview(), getAdminPaymentWebhookHistory(), getAdminRefundExceptionOverview(), getAdminPaymentLedgerReconciliation(), getAdminLedgerIntegrityOverview()]);
  return (
    <DashboardHome
      roleLabel={user.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"}
      heading="Payments & refunds"
      description="Review Razorpay booking deposits, capture status and refund history."
      nextStepTitle="Payment operations"
      nextStepDescription={`${payments.length} recent payment record(s). Refund requests are sent to Razorpay and finalized by signed webhook events.`}
    >
      <AdminPaymentOverview payments={payments} webhookEvents={webhookEvents} webhookHistory={webhookHistory} refundExceptions={refundExceptions} reconciliation={reconciliation} ledgerIntegrity={ledgerIntegrity} />
    </DashboardHome>
  );
}
