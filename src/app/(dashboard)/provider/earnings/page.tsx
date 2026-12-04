import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { getProviderEarnings } from "@/features/providers/earnings-queries";
import { requireRole } from "@/lib/auth/guards";
import { formatINR, parseRupees } from "@/lib/money";
import { PayoutBankAccountForm } from "@/components/dashboard/payout-bank-account-form";
import { getPartnerPayoutAccounts } from "@/features/providers/payout-account-service";

function money(value: string) {
  return formatINR(parseRupees(value));
}

function statusLabel(status: string) {
  return status.toLowerCase().replaceAll("_", " ");
}

export default async function ProviderEarningsPage() {
  const { user } = await requireRole(["PROVIDER"]);
  const [data, payoutAccounts] = await Promise.all([getProviderEarnings(user.id), getPartnerPayoutAccounts(user.id, "PROVIDER")]);

  return (
    <DashboardHome
      roleLabel="Professional"
      heading="Earnings & payouts"
      description="A transparent view of completed booking earnings, Climento commission and any payout records linked to your professional account."
      nextStepTitle="Your earnings overview"
      nextStepDescription="Completed and financially allocated bookings appear here."
    >
      {!data ? (
        <section className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          No professional profile is linked to this account. Contact Climento support if you think this is an error.
        </section>
      ) : (
        <div className="mt-8 space-y-8">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["Total booking value", money(data.lifetime.gross), "Completed bookings allocated to your account"],
              ["Climento commission", money(data.lifetime.commission), "Commission recorded against those bookings"],
              ["Your net earnings", money(data.lifetime.net), "Booking value after recorded platform commission"],
              ["Paid out", money(data.paidOut), "Only payouts marked PAID are counted"],
            ].map(([label, value, detail]) => (
              <article key={label} className="rounded-2xl border border-midnight/10 bg-white p-5">
                <p className="text-sm font-semibold text-slate-600">{label}</p>
                <p className="mt-3 font-display text-2xl font-extrabold text-midnight">{value}</p>
                <p className="mt-2 text-xs leading-5 text-slate-500">{detail}</p>
              </article>
            ))}
          </div>

          <section className="rounded-2xl border border-midnight/10 bg-white p-5 sm:p-6">
            <h2 className="font-display text-xl font-extrabold text-midnight">Awaiting payout allocation</h2>
            <p className="mt-2 text-sm text-slate-600">
              {money(data.accrued.net)} across {data.accrued.bookings} completed booking(s) is recorded as accrued partner payable.
              This is an accounting balance, not a promise that a bank transfer has been initiated.
            </p>
          </section>

          <section className="rounded-2xl border border-midnight/10 bg-white p-5 sm:p-6">
            <h2 className="font-display text-xl font-extrabold text-midnight">Payout bank account</h2>
            {payoutAccounts.length ? <div className="mt-4 rounded-xl bg-ivory p-4"><p className="font-semibold text-midnight">{payoutAccounts[0]?.maskedDestination}</p><p className="mt-1 text-xs text-slate-600">IFSC: {payoutAccounts[0]?.ifsc ?? "Not available"} · {payoutAccounts[0]?.verifiedAt ? "Verified for payouts" : "Pending Climento verification"}</p></div> : <><p className="mt-2 text-sm text-slate-600">Add the bank account where Climento partner payouts should be sent. You must have a verified mobile number.</p><PayoutBankAccountForm ownerKind="PROVIDER" /></>}
          </section>

          <section className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-extrabold text-midnight">Completed booking earnings</h2>
                <p className="mt-1 text-sm text-slate-600">Latest 50 booking allocations. Amounts use saved booking and commission records.</p>
                <p className="mt-1 text-xs text-slate-500">Download up to 5,000 recent financial allocations for your own records.</p>
              </div>
              <a href="/provider/earnings/export" className="inline-flex min-h-10 items-center rounded-full bg-midnight px-4 text-sm font-bold text-white hover:bg-midnight-raised">Export CSV</a>
            </div>
            {data.commissions.length ? data.commissions.map((item) => (
              <article key={item.id} className="rounded-2xl border border-midnight/10 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-extrabold uppercase tracking-wide text-peach-deep">{item.reference}</p>
                    <p className="mt-1 text-sm text-slate-500">Event: {item.eventDate.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })} · Allocated: {item.createdAt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</p>
                  </div>
                  <span className="rounded-full bg-ivory px-3 py-1.5 text-xs font-bold text-midnight">{statusLabel(item.payoutStatus ?? item.status)}</span>
                </div>
                <div className="mt-4 grid gap-3 text-sm sm:grid-cols-4">
                  <div><p className="text-xs text-slate-500">Booking value</p><p className="mt-1 font-semibold text-midnight">{money(item.gross)}</p></div>
                  <div><p className="text-xs text-slate-500">Commission ({item.rate}%)</p><p className="mt-1 font-semibold text-midnight">{money(item.commission)}</p></div>
                  <div><p className="text-xs text-slate-500">Your net</p><p className="mt-1 font-semibold text-midnight">{money(item.net)}</p></div>
                  <div><p className="text-xs text-slate-500">Payout status</p><p className="mt-1 font-semibold text-midnight">{statusLabel(item.payoutStatus ?? "NOT_SCHEDULED")}</p></div>
                </div>
              </article>
            )) : (
              <div className="rounded-2xl border border-dashed border-midnight/20 bg-white p-8 text-sm text-slate-600">
                No completed booking earnings have been allocated yet. Your earnings will appear here after a booking is completed and its ledger allocation is recorded.
              </div>
            )}
          </section>

          <section className="space-y-4">
            <div><h2 className="font-display text-xl font-extrabold text-midnight">Payout history</h2><p className="mt-1 text-sm text-slate-600">Payout records are displayed for transparency. This page cannot request or trigger a transfer.</p></div>
            {data.payouts.length ? data.payouts.map((payout) => (
              <article key={payout.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-midnight/10 bg-white p-5">
                <div><p className="font-semibold text-midnight">{money(payout.amount)}</p><p className="mt-1 text-xs text-slate-500">{payout.destination ?? "Destination not recorded"} · {payout.createdAt.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" })}</p>{payout.gatewayPayoutId ? <p className="mt-1 text-xs text-slate-500">Gateway reference: {payout.gatewayPayoutId}</p> : null}{payout.gatewayUtr ? <p className="mt-1 text-xs text-slate-500">Bank UTR: <span className="font-mono font-semibold">{payout.gatewayUtr}</span></p> : null}{payout.failureReason ? <p className="mt-2 text-xs text-rose-700">{payout.failureReason}</p> : null}</div>
                <span className="rounded-full bg-ivory px-3 py-1.5 text-xs font-bold text-midnight">{statusLabel(payout.status)}</span>
              </article>
            )) : <div className="rounded-2xl border border-dashed border-midnight/20 bg-white p-6 text-sm text-slate-600">No payout records yet.</div>}
          </section>

          <p className="rounded-xl bg-ivory p-4 text-xs leading-5 text-slate-600">
            Climento shows the RazorpayX payout reference and bank UTR when supplied by the gateway. A PAID status means RazorpayX marked the transfer processed; check the UTR with your bank if the credit is not visible.
          </p>
        </div>
      )}
    </DashboardHome>
  );
}
