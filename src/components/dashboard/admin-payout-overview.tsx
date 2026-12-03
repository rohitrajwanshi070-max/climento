import Link from "next/link";
import { QueuePartnerPayoutForm } from "@/components/dashboard/queue-partner-payout-form";
import { InitiatePartnerPayoutForm } from "@/components/dashboard/initiate-partner-payout-form";
import { RetryFailedPayoutForm } from "@/components/dashboard/retry-failed-payout-form";
import { VerifyPayoutAccountForm } from "@/components/dashboard/verify-payout-account-form";
import { RejectPayoutAccountForm } from "@/components/dashboard/reject-payout-account-form";

type PayoutOverview = Awaited<ReturnType<typeof import("@/features/admin/payout-queries").getAdminPayoutOverview>>;

function rupees(value: string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value));
}

function statusTone(status: string) {
  if (status === "PAID") return "bg-emerald-50 text-emerald-800";
  if (status === "FAILED" || status === "ON_HOLD") return "bg-rose-50 text-rose-800";
  if (status === "PROCESSING") return "bg-amber-50 text-amber-800";
  return "bg-slate-100 text-slate-700";
}

export function AdminPayoutOverview({ data }: { data: PayoutOverview }) {
  return (
    <div className="mt-8 space-y-8">
      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Accrued bookings", String(data.summary.accruedCount)],
          ["Ready for payout review", String(data.summary.readyCount)],
          ["Ready payable", rupees(data.summary.readyAmount)],
          ["Needs attention", String(data.summary.needsReviewCount)],
        ].map(([label, value]) => (
          <article key={label} className="rounded-2xl border border-midnight/10 bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</p>
            <p className="mt-2 font-display text-2xl font-extrabold text-midnight">{value}</p>
          </article>
        ))}
      </section>

      <section className="space-y-4">
        <div><h2 className="font-display text-xl font-extrabold text-midnight">Pending bank destination verification</h2><p className="mt-1 text-sm text-slate-600">Check the RazorpayX fund account and submitted bank details before approving. Unverified destinations cannot receive payouts.</p></div>
        {data.pendingPayoutAccounts.length ? data.pendingPayoutAccounts.map((account) => <article key={account.id} className="rounded-2xl border border-amber-200 bg-white p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-extrabold uppercase tracking-wide text-peach-deep">{account.partnerType} · {account.id}</p><h3 className="mt-1 font-display text-lg font-extrabold text-midnight">{account.partnerName}</h3><p className="mt-1 text-sm text-slate-600">{account.partnerContact?.name ?? "Partner"} · {account.partnerContact?.email ?? "No email"}</p></div><span className="rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800">Pending review</span></div><div className="mt-4 grid gap-2 border-t border-midnight/10 pt-4 text-sm sm:grid-cols-2"><p><span className="text-slate-500">Bank destination: </span><strong>{account.maskedDestination}</strong></p><p><span className="text-slate-500">Account holder: </span><strong>{account.accountHolderName}</strong></p><p><span className="text-slate-500">IFSC: </span><strong>{account.ifsc}</strong></p><p className="break-all"><span className="text-slate-500">RazorpayX fund account: </span><strong className="font-mono text-xs">{account.gatewayFundAccountId}</strong></p></div><VerifyPayoutAccountForm payoutAccountId={account.id} /><RejectPayoutAccountForm payoutAccountId={account.id} /></article>) : <div className="rounded-2xl border border-dashed border-midnight/20 bg-white p-6 text-sm text-slate-600">No payout bank destinations are waiting for verification.</div>}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="font-display text-xl font-extrabold text-midnight">Partner-wise payable summary</h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">Consolidated balances across completed bookings, separated into payout-ready and held amounts. A partner may have both.</p>
        </div>
        {data.partnerBalances.length ? (
          <div className="grid gap-3 lg:grid-cols-2">
            {data.partnerBalances.map((partner) => (
              <article key={partner.partnerType + partner.partnerId} className="rounded-2xl border border-midnight/10 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-peach-deep">{partner.partnerType}</p>
                    <h3 className="mt-1 font-display text-lg font-extrabold text-midnight">{partner.partnerName}</h3>
                    <p className="mt-1 text-xs text-slate-500">{partner.bookingCount} booking allocation(s) · {partner.readyCount} ready · {partner.heldCount} held</p>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 border-t border-midnight/10 pt-4">
                  <div><p className="text-xs text-slate-500">Ready for review</p><p className="mt-1 font-bold text-emerald-800">{rupees(partner.readyAmount)}</p></div>
                  <div><p className="text-xs text-slate-500">On review hold</p><p className="mt-1 font-bold text-amber-800">{rupees(partner.heldAmount)}</p></div>
                </div>
              </article>
            ))}
          </div>
        ) : <div className="rounded-2xl border border-dashed border-midnight/20 bg-white p-6 text-sm text-slate-600">Partner balances will appear when completed bookings accrue commissions.</div>}
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="font-display text-xl font-extrabold text-midnight">Accrued partner payable</h2><p className="mt-1 text-sm leading-6 text-slate-600">Completed bookings with an accrued commission allocation and no payout item. Active disputes, pending refunds and missing checks remain visible as payout holds.</p></div>
          <Link href="/admin/payouts/export" className="rounded-xl border border-midnight/15 bg-white px-4 py-2 text-sm font-bold text-midnight underline-offset-4 hover:bg-ivory">Export review CSV</Link>
        </div>
        {data.eligible.length ? data.eligible.map((item) => (
          <article key={item.id} className="rounded-2xl border border-midnight/10 bg-white p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wide text-peach-deep">{item.reference} · {item.partnerType}</p>
                <h3 className="mt-1 font-display text-lg font-extrabold text-midnight">{item.partnerName}</h3>
                <p className="mt-1 text-sm text-slate-600">{item.partnerContact?.name ?? "Partner"} · {item.partnerContact?.email ?? "No account email"}</p>
              </div>
              <span className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${item.eligible ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{item.eligible ? "Ready for review" : "Needs attention"}</span>
            </div>
            <dl className="mt-4 grid gap-3 border-t border-midnight/10 pt-4 text-sm sm:grid-cols-4">
              <div><dt className="text-xs text-slate-500">Booking value</dt><dd className="mt-1 font-bold text-midnight">{rupees(item.grossAmount)}</dd></div>
              <div><dt className="text-xs text-slate-500">Climento commission ({item.rate}%)</dt><dd className="mt-1 font-bold text-midnight">{rupees(item.commissionAmount)}</dd></div>
              <div><dt className="text-xs text-slate-500">Captured after refunds</dt><dd className="mt-1 font-bold text-midnight">{rupees(item.capturedNetAmount)}</dd></div>
              <div><dt className="text-xs text-slate-500">Partner payable</dt><dd className="mt-1 font-bold text-midnight">{rupees(item.netAmount)}</dd></div>
            </dl>
            {item.payoutDestinations.length ? (
              <div className="mt-4 border-t border-midnight/10 pt-3">
                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Verified payout destination</p>
                {item.payoutDestinations.map((account, index) => <p key={account.maskedDestination + index} className="mt-1 text-sm text-midnight">{account.label} · {account.maskedDestination}{account.isDefault ? " · Default" : ""}</p>)}
              </div>
            ) : null}
            {!item.eligible && item.reason ? <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">{item.reason}</p> : null}
            {item.canQueuePayout ? <QueuePartnerPayoutForm commissionId={item.id} /> : item.eligible ? <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">A verified RazorpayX fund account is required before this payable can be queued.</p> : null}
          </article>
        )) : <div className="rounded-2xl border border-dashed border-midnight/20 bg-white p-8 text-sm text-slate-600">No accrued partner payable is waiting for payout review.</div>}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="font-display text-xl font-extrabold text-midnight">Payout history</h2>
          <p className="mt-1 text-sm text-slate-600">Latest 100 payout records. Admins can initiate an approved transfer only after the payable has been reserved and a verified RazorpayX destination is linked.</p>
        </div>
        {data.payouts.length ? data.payouts.map((payout) => (
          <article key={payout.id} className="rounded-2xl border border-midnight/10 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wide text-peach-deep">{payout.id}</p>
                <h3 className="mt-1 font-bold text-midnight">{payout.partnerName}</h3>
                <p className="mt-1 text-sm text-slate-600">{payout.destination} · {payout.itemCount} booking item(s)</p>
              </div>
              <span className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${statusTone(payout.status)}`}>{payout.status.replaceAll("_", " ")}</span>
            </div>
            <div className="mt-3 flex flex-wrap justify-between gap-2 border-t border-midnight/10 pt-3 text-sm">
              <span className="font-bold text-midnight">{rupees(payout.amount)}</span>
              <span className="text-xs text-slate-500">Created {payout.createdAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</span>
            </div>
            {payout.gatewayPayoutId ? <p className="mt-2 break-all font-mono text-xs text-slate-500">Gateway payout: {payout.gatewayPayoutId}</p> : null}
            {payout.failureReason ? <p className="mt-2 text-xs text-rose-700">Failure: {payout.failureReason}</p> : null}
            {payout.canInitiate ? <InitiatePartnerPayoutForm payoutId={payout.id} /> : null}
            {payout.canRetry ? <RetryFailedPayoutForm payoutId={payout.id} /> : null}
          </article>
        )) : <div className="rounded-2xl border border-dashed border-midnight/20 bg-white p-8 text-sm text-slate-600">No payout records have been created.</div>}
      </section>

      <div className="rounded-2xl border border-midnight/10 bg-ivory/70 p-5 text-sm leading-6 text-slate-600">
        Eligible booking payables are reserved first, then an administrator can explicitly initiate a RazorpayX transfer. The server rechecks booking completion, refunds, disputes, exact allocation totals and the verified destination; each gateway attempt uses its own persisted idempotency key, so a confirmed failed transfer can be retried without reusing the previous gateway request. Signed payout webhooks reconcile final status. Configure RAZORPAYX_ACCOUNT_NUMBER and RazorpayX credentials before enabling real transfers.
        <p className="mt-3"><Link href="/admin/ledger" className="font-bold text-midnight underline underline-offset-4">Open the double-entry financial ledger</Link></p>
      </div>
    </div>
  );
}
