import Link from "next/link";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { getAdminOperationsMetrics } from "@/features/admin/operations-metrics";
import { requireRole } from "@/lib/auth/guards";

const number = (value: number) => new Intl.NumberFormat("en-IN").format(value);

function Metric({ label, value, detail }: { label: string; value: number; detail: string }) {
  return (
    <article className="rounded-2xl border border-midnight/10 bg-white p-5 shadow-[0_12px_35px_rgba(16,28,44,0.04)]">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">{label}</p>
      <p className="mt-3 font-display text-3xl font-extrabold tabular-nums text-midnight">{number(value)}</p>
      <p className="mt-2 text-xs leading-5 text-slate-500">{detail}</p>
    </article>
  );
}

export default async function AdminReportsPage() {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const metrics = await getAdminOperationsMetrics();

  return (
    <DashboardHome
      roleLabel={user.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"}
      heading="Operations reports"
      description="A live read-only snapshot of marketplace activity, booking flow, trust queues and financial records."
      nextStepTitle="Marketplace health overview"
      nextStepDescription="Counts are read directly from the database. Financial totals and payout execution are deliberately excluded from this operational snapshot."
    >
      <div className="space-y-8">
        <section>
          <h2 className="mb-4 font-display text-xl font-extrabold text-midnight">Marketplace</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Metric label="Customers" value={metrics.marketplace.customers} detail="Registered customer accounts" />
            <Metric label="Professionals" value={metrics.marketplace.providers} detail="Professional profiles" />
            <Metric label="Agencies" value={metrics.marketplace.agencies} detail="Agency workspaces" />
          </div>
        </section>
        <section>
          <h2 className="mb-4 font-display text-xl font-extrabold text-midnight">Bookings and payments</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Metric label="All bookings" value={metrics.bookings.total} detail="Every booking record" />
            <Metric label="Awaiting response" value={metrics.bookings.pending} detail="Requests awaiting provider or agency action" />
            <Metric label="Completed bookings" value={metrics.bookings.completed} detail="Bookings marked completed" />
            <Metric label="Payment records" value={metrics.payments.total} detail="All gateway payment records" />
            <Metric label="Captured payments" value={metrics.payments.captured} detail="Captured or partially refunded records" />
          </div>
        </section>
        <section>
          <h2 className="mb-4 font-display text-xl font-extrabold text-midnight">Trust and finance operations</h2>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Metric label="Open disputes" value={metrics.operations.openDisputes} detail="Open or under-review booking disputes" />
            <Metric label="Open support tickets" value={metrics.operations.openTickets} detail="Open or in-progress support requests" />
            <Metric label="Pending verification" value={metrics.operations.pendingVerifications} detail="Professional or agency verification queue" />
            <Metric label="Payout records" value={metrics.finance.payouts} detail="Recorded payout records; not proof of transfer" />
            <Metric label="Ledger transactions" value={metrics.finance.ledgerTransactions} detail="Financial journal transaction count" />
          </div>
        </section>
        <nav className="flex flex-wrap gap-3 border-t border-midnight/10 pt-6" aria-label="Admin report shortcuts">\n          <Link className="rounded-full bg-peach px-5 py-3 text-sm font-bold text-midnight" href="/admin/reports/export">Export CSV</Link>
          <Link className="rounded-full bg-midnight px-5 py-3 text-sm font-bold text-white" href="/admin/ledger">Financial ledger</Link>
          <Link className="rounded-full border border-midnight/15 px-5 py-3 text-sm font-bold text-midnight" href="/admin/payouts">Payout review</Link>
          <Link className="rounded-full border border-midnight/15 px-5 py-3 text-sm font-bold text-midnight" href="/admin/disputes">Disputes</Link>
          <Link className="rounded-full border border-midnight/15 px-5 py-3 text-sm font-bold text-midnight" href="/admin/verification">Verification</Link>
        </nav>
      </div>
    </DashboardHome>
  );
}
