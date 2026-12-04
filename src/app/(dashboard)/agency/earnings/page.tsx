import "server-only";

import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { formatINR, parseRupees, toDecimalString } from "@/lib/money";
import { PayoutBankAccountForm } from "@/components/dashboard/payout-bank-account-form";
import { getPartnerPayoutAccounts } from "@/features/providers/payout-account-service";

const money = (value: string) => formatINR(parseRupees(value));
const label = (value: string) => value.toLowerCase().replaceAll("_", " ");

export default async function AgencyEarningsPage() {
  const { user } = await requireRole(["AGENCY_OWNER", "AGENCY_MEMBER"]);
  const agency = await prisma.agency.findFirst({
    where: {
      isActive: true,
      OR: [
        { ownerId: user.id },
        { members: { some: { userId: user.id, status: "ACTIVE", OR: [{ role: "OWNER" }, { permissions: { has: "agency.earnings.view" } }] } } },
      ],
    },
    select: { id: true },
  });

  const [lifetime, accrued, paid, rows, payouts] = agency ? await Promise.all([
    prisma.commission.aggregate({ where: { agencyId: agency.id, status: { in: ["ACCRUED", "SETTLED"] } }, _sum: { baseAmount: true, amount: true }, _count: { _all: true } }),
    prisma.commission.aggregate({ where: { agencyId: agency.id, status: "ACCRUED" }, _sum: { baseAmount: true, amount: true }, _count: { _all: true } }),
    prisma.payoutItem.aggregate({ where: { payout: { agencyId: agency.id, status: "PAID" } }, _sum: { netAmount: true } }),
    prisma.commission.findMany({ where: { agencyId: agency.id, status: { in: ["ACCRUED", "SETTLED"] } }, orderBy: { createdAt: "desc" }, take: 50, select: { id: true, rate: true, baseAmount: true, amount: true, status: true, createdAt: true, booking: { select: { reference: true, startAt: true, payoutItem: { select: { payout: { select: { status: true } } } } } } } }),
    prisma.payout.findMany({ where: { agencyId: agency.id }, orderBy: { createdAt: "desc" }, take: 10, select: { id: true, amount: true, status: true, createdAt: true, failureReason: true, gatewayPayoutId: true, gatewayUtr: true, payoutAccount: { select: { maskedDestination: true, label: true } } } }),
  ]) : [null, null, null, [], []];

  const payoutAccounts = agency && user.role === "AGENCY_OWNER" ? await getPartnerPayoutAccounts(user.id, "AGENCY") : [];

  const net = (base: { toString(): string } | null, fee: { toString(): string } | null) =>
    toDecimalString(parseRupees(base?.toString() ?? "0") - parseRupees(fee?.toString() ?? "0"));

  return <DashboardHome roleLabel="Agency" heading="Agency earnings & payouts" description="A read-only view of completed agency booking earnings, Climento commission and payout records." nextStepTitle="Agency financial overview" nextStepDescription="Only completed bookings with recorded financial allocations appear here.">
    {!agency ? <section className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">Agency workspace not found, or your account does not have permission to view its earnings.</section> : <div className="mt-8 space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Total booking value", money(lifetime?._sum.baseAmount?.toString() ?? "0"), "Completed bookings allocated"],
          ["Climento commission", money(lifetime?._sum.amount?.toString() ?? "0"), "Saved platform commission"],
          ["Agency net earnings", money(net(lifetime?._sum.baseAmount ?? null, lifetime?._sum.amount ?? null)), "After recorded commission"],
          ["Paid out", money(paid?._sum.netAmount?.toString() ?? "0"), "Only payouts marked PAID"],
        ].map(([title, value, detail]) => <article key={title} className="rounded-2xl border border-midnight/10 bg-white p-5"><p className="text-sm font-semibold text-slate-600">{title}</p><p className="mt-3 font-display text-2xl font-extrabold text-midnight">{value}</p><p className="mt-2 text-xs text-slate-500">{detail}</p></article>)}
      </div>
      <section className="rounded-2xl border border-midnight/10 bg-white p-5"><h2 className="font-display text-xl font-extrabold text-midnight">Awaiting payout allocation</h2><p className="mt-2 text-sm text-slate-600">{money(net(accrued?._sum.baseAmount ?? null, accrued?._sum.amount ?? null))} across {accrued?._count._all ?? 0} completed booking(s) is accrued agency payable, not a bank transfer.</p></section>
      <section className="rounded-2xl border border-midnight/10 bg-white p-5 sm:p-6"><h2 className="font-display text-xl font-extrabold text-midnight">Payout bank account</h2>{user.role !== "AGENCY_OWNER" ? <p className="mt-2 text-sm text-slate-600">Only the agency owner can manage payout bank details.</p> : payoutAccounts.length ? <div className="mt-4 rounded-xl bg-ivory p-4"><p className="font-semibold text-midnight">{payoutAccounts[0]?.maskedDestination}</p><p className="mt-1 text-xs text-slate-600">IFSC: {payoutAccounts[0]?.ifsc ?? "Not available"} · {payoutAccounts[0]?.verifiedAt ? "Verified for payouts" : "Pending Climento verification"}</p></div> : <><p className="mt-2 text-sm text-slate-600">Add the agency bank account for future payouts. The owner mobile number must be verified.</p><PayoutBankAccountForm ownerKind="AGENCY" /></>}</section>
      <section className="space-y-4"><div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="font-display text-xl font-extrabold text-midnight">Completed booking earnings</h2><p className="mt-1 text-sm text-slate-600">Latest 50 allocations are shown here; download up to 5,000 recent agency records.</p></div><a href="/agency/earnings/export" className="inline-flex min-h-10 items-center rounded-full bg-midnight px-4 text-sm font-bold text-white hover:bg-midnight-raised">Export CSV</a></div>
        {rows.length ? rows.map((item) => <article key={item.id} className="rounded-2xl border border-midnight/10 bg-white p-5"><div className="flex flex-wrap justify-between gap-3"><div><p className="text-xs font-extrabold text-peach-deep">{item.booking.reference}</p><p className="mt-1 text-xs text-slate-500">Event: {item.booking.startAt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })} · Allocated: {item.createdAt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</p></div><span className="rounded-full bg-ivory px-3 py-1.5 text-xs font-bold">{label(item.booking.payoutItem?.payout.status ?? item.status)}</span></div><div className="mt-4 grid gap-3 text-sm sm:grid-cols-4"><div><p className="text-xs text-slate-500">Booking value</p><p className="font-semibold">{money(item.baseAmount.toString())}</p></div><div><p className="text-xs text-slate-500">Commission ({item.rate.toString()}%)</p><p className="font-semibold">{money(item.amount.toString())}</p></div><div><p className="text-xs text-slate-500">Agency net</p><p className="font-semibold">{money(net(item.baseAmount, item.amount))}</p></div><div><p className="text-xs text-slate-500">Payout status</p><p className="font-semibold">{label(item.booking.payoutItem?.payout.status ?? "NOT_SCHEDULED")}</p></div></div></article>) : <div className="rounded-2xl border border-dashed border-midnight/20 bg-white p-7 text-sm text-slate-600">No completed agency booking allocations yet.</div>}
      </section>
      <section className="space-y-4"><div><h2 className="font-display text-xl font-extrabold text-midnight">Payout history</h2><p className="text-sm text-slate-600">Read-only payout records; no transfer can be initiated here.</p></div>
        {payouts.length ? payouts.map((p) => <article key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-midnight/10 bg-white p-5"><div><p className="font-semibold">{money(p.amount.toString())}</p><p className="mt-1 text-xs text-slate-500">{p.payoutAccount?.maskedDestination ?? p.payoutAccount?.label ?? "Destination not recorded"} · {p.createdAt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</p>{p.gatewayPayoutId ? <p className="mt-1 text-xs text-slate-500">Gateway reference: {p.gatewayPayoutId}</p> : null}{p.gatewayUtr ? <p className="mt-1 text-xs text-slate-500">Bank UTR: <span className="font-mono font-semibold">{p.gatewayUtr}</span></p> : null}{p.failureReason ? <p className="mt-2 text-xs text-rose-700">{p.failureReason}</p> : null}</div><span className="rounded-full bg-ivory px-3 py-1.5 text-xs font-bold">{label(p.status)}</span></article>) : <p className="rounded-xl border border-dashed border-midnight/20 bg-white p-6 text-sm text-slate-600">No payout records yet.</p>}
      </section>
      <p className="rounded-xl bg-ivory p-4 text-xs leading-5 text-slate-600">Climento shows the RazorpayX payout reference and bank UTR when supplied by the gateway. A PAID status means RazorpayX marked the transfer processed; check the UTR with your bank if the credit is not visible.</p>
    </div>}
  </DashboardHome>;
}
