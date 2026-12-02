import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { requireRole } from "@/lib/auth/guards";

export default async function AdminDashboardPage() {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  return (
    <DashboardHome roleLabel={user.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"} heading={`Welcome, ${user.name.split(" ")[0]}`} description="This is the protected Climento administration entry point." nextStepTitle="Administration tools are being built in stages" nextStepDescription="Support requests, customer reviews, booking disputes, professional verification and Razorpay payment/refund monitoring are available to review. The financial ledger now records verified captures and processed refunds; provider payout operations and full accounting reports remain upcoming.">
      <section className="mt-10 max-w-4xl rounded-[1.75rem] border border-midnight/10 bg-white p-6 shadow-[0_16px_50px_rgba(16,28,44,0.06)] sm:p-9">
        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Support operations</p>
        <h2 className="mt-3 font-display text-xl font-extrabold text-midnight sm:text-2xl">Manage customer and professional requests</h2>
        <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-600">Open support tickets, reply to the requester and update the request status from one inbox.</p>
        <Link href="/admin/categories" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-midnight/15 px-5 text-sm font-bold text-midnight transition hover:border-peach-deep hover:bg-ivory">Manage service categories <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        <Link href="/admin/catalogue" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-midnight/15 px-5 text-sm font-bold text-midnight transition hover:border-peach-deep hover:bg-ivory">Moderate service catalogue <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        <Link href="/admin/reviews" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-midnight/15 px-5 text-sm font-bold text-midnight transition hover:border-peach-deep hover:bg-ivory">Moderate customer reviews <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        <Link href="/admin/verification" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-midnight/15 px-5 text-sm font-bold text-midnight transition hover:border-peach-deep hover:bg-ivory">Review professional verification <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        <Link href="/admin/support" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-midnight px-5 text-sm font-bold text-white transition hover:bg-midnight-raised">Open support inbox <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        <Link href="/admin/disputes" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-midnight/15 px-5 text-sm font-bold text-midnight transition hover:border-peach-deep hover:bg-ivory">Manage booking disputes <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        <Link href="/admin/payments" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-midnight/15 px-5 text-sm font-bold text-midnight transition hover:border-peach-deep hover:bg-ivory">Review payments and refunds <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        <Link href="/admin/ledger" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-midnight/15 px-5 text-sm font-bold text-midnight transition hover:border-peach-deep hover:bg-ivory">Open financial ledger <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        <Link href="/admin/payouts" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-midnight/15 px-5 text-sm font-bold text-midnight transition hover:border-peach-deep hover:bg-ivory">Review partner payouts <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        <Link href="/admin/audit" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-midnight/15 px-5 text-sm font-bold text-midnight transition hover:border-peach-deep hover:bg-ivory">View audit log <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
        {user.role === "SUPER_ADMIN" ? <Link href="/admin/settings" className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-midnight/15 px-5 text-sm font-bold text-midnight transition hover:border-peach-deep hover:bg-ivory">Manage platform settings <ArrowRight className="h-4 w-4" aria-hidden="true" /></Link> : null}
      </section>
    </DashboardHome>
  );
}
