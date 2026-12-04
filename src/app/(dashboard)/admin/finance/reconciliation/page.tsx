import Link from "next/link";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { getAdminPayoutOverview } from "@/features/admin/payout-queries";
import {
  getAdminPaymentLedgerReconciliation,
  getAdminPaymentWebhookOverview,
  getAdminRefundExceptionOverview,
} from "@/features/payments/service";
import { requireRole } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

function money(value: string | number) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value));
}
function date(value: Date) {
  return new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(value);
}
function Section({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold text-slate-900">{title}</h2><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">{count} item(s)</span></div>
    {children}
  </section>;
}
function Empty() { return <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">No exceptions found in this check.</p>; }

export default async function AdminFinanceReconciliationPage() {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const [ledger, webhooks, refunds, payouts] = await Promise.all([
    getAdminPaymentLedgerReconciliation(),
    getAdminPaymentWebhookOverview(),
    getAdminRefundExceptionOverview(),
    getAdminPayoutOverview(),
  ]);
  const payoutExceptions = payouts.payouts.filter((item) => item.status === "FAILED" || (["PENDING", "PROCESSING"].includes(item.status) && !item.gatewayPayoutId));
  const totalExceptions = ledger.issues.length + webhooks.length + refunds.length + payoutExceptions.length;
  return <DashboardHome roleLabel={user.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"} heading="Finance reconciliation" description="Read-only exception monitoring across captured-payment ledger postings, webhook processing, delayed refunds and partner payouts." nextStepTitle="Finance control room" nextStepDescription={`${totalExceptions} exception(s) across the latest reconciliation windows. This screen never changes balances or initiates transfers.`}>
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        {[
          ["Payments checked", ledger.checked],
          ["Ledger exceptions", ledger.issues.length],
          ["Unprocessed webhooks", webhooks.length],
          ["Delayed refunds", refunds.length],
          ["Payouts needing review", payoutExceptions.length],
        ].map(([label, value]) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4"><p className="text-xs font-medium text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold text-slate-950">{value}</p></div>)}
      </div>
      <div className="flex flex-wrap gap-3 text-sm"><Link className="rounded-lg bg-slate-900 px-4 py-2 font-semibold text-white" href="/admin/payments">Open payment operations</Link><Link className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700" href="/admin/payouts">Open payout operations</Link><Link className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700" href="/admin/finance/reconciliation/export">Export exception report CSV</Link></div>
      <Section title="Payment ledger mismatches" count={ledger.issues.length}>
        {ledger.issues.length === 0 ? <Empty /> : <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="py-2 pr-3">Payment ID</th><th className="py-2">Exception</th></tr></thead><tbody>{ledger.issues.map((issue, index) => <tr key={issue.paymentId + issue.code + index} className="border-b last:border-0"><td className="py-3 pr-3 font-mono text-xs">{issue.paymentId}</td><td className="py-3 font-medium text-rose-700">{issue.code.replaceAll("_", " ")}</td></tr>)}</tbody></table></div>}
        <p className="mt-3 text-xs text-slate-500">Checks the latest 100 captured or refunded payment records against immutable Climento ledger entries; it is not a bank settlement statement.</p>
      </Section>
      <Section title="Webhook processing exceptions" count={webhooks.length}>
        {webhooks.length === 0 ? <Empty /> : <div className="space-y-3">{webhooks.map((event) => <div key={event.id} className="rounded-xl border border-slate-200 p-3"><div className="flex flex-wrap justify-between gap-2"><span className="font-semibold text-slate-900">{event.eventType}</span><span className="text-xs font-semibold text-rose-700">{event.state}</span></div><p className="mt-1 break-all font-mono text-xs text-slate-500">{event.eventId}</p><p className="mt-1 text-xs text-slate-500">Received {date(event.receivedAt)}</p>{event.error ? <p className="mt-2 text-sm text-rose-700">{event.error}</p> : null}</div>)}</div>}
      </Section>
      <Section title="Delayed refunds" count={refunds.length}>
        {refunds.length === 0 ? <Empty /> : <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="py-2 pr-3">Booking</th><th className="py-2 pr-3">Amount</th><th className="py-2 pr-3">State</th><th className="py-2 pr-3">Gateway reference</th><th className="py-2">Last update</th></tr></thead><tbody>{refunds.map((refund) => <tr key={refund.id} className="border-b last:border-0"><td className="py-3 pr-3 font-semibold">{refund.booking.reference}</td><td className="py-3 pr-3">{money(refund.amount)}</td><td className="py-3 pr-3 text-amber-700">{refund.state}</td><td className="py-3 pr-3 font-mono text-xs">{refund.gatewayRefundId ?? "Missing"}</td><td className="py-3">{date(refund.updatedAt)}</td></tr>)}</tbody></table></div>}
        <p className="mt-3 text-xs text-slate-500">Only PENDING/PROCESSING refunds older than 15 minutes are listed. Confirm gateway state before any manual intervention.</p>
      </Section>
      <Section title="Partner payout exceptions" count={payoutExceptions.length}>
        {payoutExceptions.length === 0 ? <Empty /> : <div className="overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm"><thead><tr className="border-b text-xs text-slate-500"><th className="py-2 pr-3">Partner</th><th className="py-2 pr-3">Amount</th><th className="py-2 pr-3">Status</th><th className="py-2 pr-3">Gateway reference</th><th className="py-2">Reason</th></tr></thead><tbody>{payoutExceptions.map((payout) => <tr key={payout.id} className="border-b last:border-0"><td className="py-3 pr-3 font-semibold">{payout.partnerName}</td><td className="py-3 pr-3">{money(payout.amount)}</td><td className="py-3 pr-3 text-rose-700">{payout.status}</td><td className="py-3 pr-3 font-mono text-xs">{payout.gatewayPayoutId ?? "Not submitted"}</td><td className="py-3">{payout.failureReason ?? "Awaiting independent admin approval or gateway confirmation"}</td></tr>)}</tbody></table></div>}
      </Section>
      <p className="text-xs text-slate-500">Operational safeguard: this page is read-only. It does not mark payments as settled, resolve ledger differences, retry refunds, or submit payout transfers. Use gateway dashboards and the linked audited workflows to investigate each exception.</p>
    </div>
  </DashboardHome>;
}
