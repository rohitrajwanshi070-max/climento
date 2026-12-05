import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { requireRole } from "@/lib/auth/guards";
import { getAdminOperationsMetrics } from "@/features/admin/operations-metrics";

const adminLinks: Array<[string, string]> = [
  ["/admin/reports", "Operations reports"],
  ["/admin/users", "Manage customer & professional accounts"],
  ["/admin/bookings", "Manage marketplace bookings"],
  ["/admin/providers", "Manage professional listings"],
  ["/admin/agencies", "Manage agency accounts and listings"],
  ["/admin/promotions", "Manage promotions & campaigns"],
  ["/admin/featured", "Manage featured professionals"],
  ["/admin/plans", "Manage subscription plans"],
  ["/admin/content", "Manage website content"],
  ["/admin/categories", "Manage service categories"],
  ["/admin/catalogue", "Moderate service catalogue"],
  ["/admin/reviews", "Moderate customer reviews"],
  ["/admin/verification", "Review professional verification"],
  ["/admin/support", "Open support inbox"],
  ["/admin/disputes", "Manage booking disputes"],
  ["/admin/fraud", "Review fraud & safety signals"],
  ["/admin/payments", "Review payments and refunds"],
  ["/admin/invoices", "Review invoice drafts"],
  ["/admin/notifications", "Email, SMS & WhatsApp delivery queue"],
  ["/admin/ledger", "Open financial ledger"],
  ["/admin/payouts", "Review partner payouts"],
  ["/admin/audit", "View audit log"],
];

export default async function AdminDashboardPage() {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const metrics = await getAdminOperationsMetrics();
  return (
    <DashboardHome roleLabel={user.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"} heading={`Welcome, ${user.name.split(" ")[0]}`} description="This is the protected Climento administration entry point." nextStepTitle="Administration tools" nextStepDescription="Review trust queues, booking disputes, payments, financial records and marketplace operations from one protected workspace.">
      <section className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Live marketplace overview">
        {[
          ["Customers", metrics.marketplace.customers],
          ["Professionals", metrics.marketplace.providers],
          ["Agencies", metrics.marketplace.agencies],
          ["Bookings", metrics.bookings.total],
          ["Pending bookings", metrics.bookings.pending],
          ["Open disputes", metrics.operations.openDisputes],
          ["Open support tickets", metrics.operations.openTickets],
          ["Pending verification", metrics.operations.pendingVerifications],
          ["Failed payments", metrics.payments.failed],
          ["Pending refunds", metrics.finance.pendingRefunds],
          ["Payouts awaiting action", metrics.finance.pendingPayouts],
          ["Email notifications queued", metrics.notifications.queuedEmailDeliveries],
          ["Email notifications failed", metrics.notifications.failedEmailDeliveries],
        ].map(([label, value]) => (
          <article key={label} className="rounded-2xl border border-midnight/10 bg-white p-5 shadow-[0_8px_28px_rgba(16,28,44,0.035)]">
            <p className="text-sm font-semibold text-slate-600">{label}</p>
            <p className="mt-3 font-display text-3xl font-extrabold tabular-nums text-midnight">{value}</p>
          </article>
        ))}
      </section>
      <section className="mt-8 max-w-4xl rounded-[1.75rem] border border-midnight/10 bg-white p-6 shadow-[0_16px_50px_rgba(16,28,44,0.06)] sm:p-9">
        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Support operations</p>
        <h2 className="mt-3 font-display text-xl font-extrabold text-midnight sm:text-2xl">Manage customer and professional requests</h2>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600">Open support tickets, reply to the requester and update the request status from one inbox.</p>
        {adminLinks.map(([href, label], index) => (
          <Link key={href} href={href} className={`mt-3 inline-flex min-h-11 items-center gap-2 rounded-full ${index === 0 ? "bg-midnight text-white hover:bg-midnight-raised" : "border border-midnight/15 text-midnight hover:border-peach-deep hover:bg-ivory"} px-5 text-sm font-bold transition`}>
            {label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ))}
        {user.role === "SUPER_ADMIN" ? <Link href="/admin/settings" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-midnight/15 px-5 text-sm font-bold text-midnight transition hover:border-peach-deep hover:bg-ivory">Manage platform settings <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link> : null}
      </section>
    </DashboardHome>
  );
}
