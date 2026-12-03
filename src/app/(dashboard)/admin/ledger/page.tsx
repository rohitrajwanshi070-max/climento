import Link from "next/link";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { getAdminLedgerOverview, getAdminPaymentLedgerReconciliation } from "@/features/payments/service";
import { requireRole } from "@/lib/auth/guards";

function rupees(value: string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value));
}

export default async function AdminLedgerPage() {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const [ledger, paymentReconciliation] = await Promise.all([getAdminLedgerOverview(), getAdminPaymentLedgerReconciliation()]);

  return (
    <DashboardHome
      roleLabel={user.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"}
      heading="Financial ledger"
      description="Immutable double-entry records for verified Razorpay captures and completed refunds."
      nextStepTitle="Accounting integrity"
      nextStepDescription="Every posted movement is written with equal debit and credit entries in the same database transaction as its payment or refund state change."
    >
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/admin/payments" className="inline-flex min-h-10 items-center rounded-full border border-midnight/15 px-4 text-sm font-bold text-midnight hover:bg-ivory">Back to payments</Link>
      </div>

      <section className="mt-6 rounded-2xl border border-midnight/10 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-extrabold text-midnight">Ledger-wide reconciliation</h2>
            <p className="mt-1 text-sm text-slate-600">All posted debit and credit entries across the ledger.</p>
          </div>
          <span className={ledger.directionTotals.balanced ? "rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700" : "rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700"}>
            {ledger.directionTotals.balanced ? "Debits = credits" : "Reconciliation difference"}
          </span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-ivory/70 p-3">
            <p className="text-xs font-bold text-slate-500">Total debits</p>
            <p className="mt-1 font-display text-xl font-extrabold text-midnight">{rupees(ledger.directionTotals.debit)}</p>
          </div>
          <div className="rounded-xl bg-ivory/70 p-3">
            <p className="text-xs font-bold text-slate-500">Total credits</p>
            <p className="mt-1 font-display text-xl font-extrabold text-midnight">{rupees(ledger.directionTotals.credit)}</p>
          </div>
          <div className="rounded-xl bg-ivory/70 p-3">
            <p className="text-xs font-bold text-slate-500">Absolute difference</p>
            <p className="mt-1 font-display text-xl font-extrabold text-midnight">{rupees(ledger.directionTotals.difference)}</p>
          </div>
        </div>
        {!ledger.directionTotals.balanced ? <p className="mt-3 text-sm font-semibold text-red-700">Ledger totals do not balance. Pause manual payout decisions and investigate the underlying postings.</p> : null}
      </section>

      <section className="mt-6 grid gap-3 sm:grid-cols-2">
        {ledger.accountTotals.map((account) => (
          <article key={account.accountCode + account.direction} className="rounded-2xl border border-midnight/10 bg-white p-5">
            <p className="text-xs font-extrabold uppercase tracking-wide text-slate-500">{account.accountCode.replaceAll("_", " ")} · {account.direction}</p>
            <p className="mt-2 font-display text-2xl font-extrabold text-midnight">{rupees(account.amount)}</p>
            <p className="mt-1 text-xs text-slate-500">{account.count} ledger entr{account.count === 1 ? "y" : "ies"}</p>
          </article>
        ))}
      </section>

      <section className="mt-8 rounded-2xl border border-midnight/10 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-extrabold text-midnight">Payment-to-ledger checks</h2>
            <p className="mt-1 text-sm text-slate-600">Read-only checks for the latest {paymentReconciliation.checked} captured payments and their processed refunds.</p>
          </div>
          <span className={paymentReconciliation.issues.length === 0 ? "rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700" : "rounded-full bg-red-50 px-3 py-1 text-xs font-bold text-red-700"}>
            {paymentReconciliation.issues.length === 0 ? "No mismatches found" : paymentReconciliation.issues.length + " issue(s) found"}
          </span>
        </div>
        {paymentReconciliation.issues.length ? (
          <div className="mt-4 space-y-2">
            {paymentReconciliation.issues.map((issue, index) => (
              <div key={issue.paymentId + issue.code + index} className="rounded-xl border border-red-200 bg-red-50/60 p-3">
                <p className="text-sm font-bold text-red-800">{issue.code.replaceAll("_", " ")}</p>
                <p className="mt-1 break-all text-xs text-red-700">Payment ID: {issue.paymentId}</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="mt-3 text-sm text-slate-600">No capture/refund ledger mismatch was detected in this check window. This does not verify gateway bank settlement.</p>
        )}
      </section>

      <section className="mt-8 space-y-4">
        <div>
          <h2 className="font-display text-xl font-extrabold text-midnight">Recent ledger postings</h2>
          <p className="mt-1 text-sm text-slate-600">Latest 100 posted transactions. Each posting displays its debit and credit legs.</p>
        </div>
        {ledger.transactions.length ? ledger.transactions.map((transaction) => (
          <article key={transaction.id} className="rounded-2xl border border-midnight/10 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wide text-peach-deep">{transaction.sourceType.replaceAll("_", " ")}</p>
                <h3 className="mt-1 font-bold text-midnight">{transaction.description}</h3>
                <p className="mt-1 text-xs text-slate-500">{transaction.postedAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST · Source {transaction.sourceId}</p>
              </div>
              <span className="rounded-full bg-ivory px-3 py-1 text-xs font-bold text-midnight">{transaction.entries.length} entries</span>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead><tr className="border-b border-midnight/10 text-xs text-slate-500"><th className="py-2 pr-3">Account</th><th className="py-2 pr-3">Direction</th><th className="py-2 text-right">Amount</th></tr></thead>
                <tbody>{transaction.entries.map((entry) => (
                  <tr key={entry.id} className="border-b border-midnight/5 last:border-0">
                    <td className="py-2 pr-3 font-semibold text-midnight">{entry.accountCode.replaceAll("_", " ")}</td>
                    <td className="py-2 pr-3 text-slate-600">{entry.direction}</td>
                    <td className="py-2 text-right font-semibold tabular-nums text-midnight">{rupees(entry.amount)}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          </article>
        )) : <div className="rounded-2xl border border-dashed border-midnight/20 bg-white p-8 text-sm text-slate-600">No ledger entries yet. New verified captures and processed refunds will appear here. Historical payments are not automatically backfilled.</div>}
      </section>
    </DashboardHome>
  );
}
