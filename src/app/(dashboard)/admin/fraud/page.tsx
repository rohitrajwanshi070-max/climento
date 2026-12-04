import Link from "next/link";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { getRecentFraudSignals } from "@/features/admin/audit-queries";
import { requireRole } from "@/lib/auth/guards";

const labels: Record<string, string> = {
  "booking.abuse.blocked": "Suspicious booking blocked",
  "messaging.off_platform_blocked": "Off-platform contact/payment blocked",
  "payment.checkout_rate_limited": "Repeated payment failures",
  "messaging.off_platform_edit_blocked": "Off-platform contact attempt in edited message",
  "dispute.off_platform_contact_blocked": "Off-platform contact/payment blocked in dispute",
  "payout.gateway_response_mismatch": "Payout gateway response mismatch — manual reconciliation required",
  "payment.refund.gateway_failed": "Gateway refund failed — customer follow-up required",
  "booking.completion_financial_mismatch": "Booking payment totals do not reconcile — completion blocked",
};

export default async function AdminFraudPage() {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const events = await getRecentFraudSignals();

  return (
    <DashboardHome
      roleLabel={user.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"}
      heading="Fraud & safety signals"
      description="Review booking abuse, off-platform contact attempts in chats and disputes, and repeated payment failures, refund failures and payout gateway mismatches detected by Climento."
      nextStepTitle="Risk monitoring"
      nextStepDescription="This is a read-only safety queue. Events are recorded for investigation; no account is automatically suspended by these signals."
    >
      <div className="mt-6">
        <Link href="/admin" className="inline-flex min-h-10 items-center rounded-full border border-midnight/15 px-4 text-sm font-bold text-midnight hover:bg-ivory">Back to administration</Link>
      </div>
      <section className="mt-8 space-y-3">
        {events.length ? events.map((event) => (
          <article key={event.id} className="rounded-2xl border border-midnight/10 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wide text-peach-deep">{labels[event.action] ?? event.action}</p>
                <h2 className="mt-1 font-bold text-midnight">{event.actor?.name ?? "System"} <span className="font-normal text-slate-500">· {event.actor?.role?.replaceAll("_", " ") ?? "SYSTEM"}</span></h2>
                {event.actor?.email ? <p className="mt-1 text-xs text-slate-500">{event.actor.email}</p> : null}
                <p className="mt-2 text-xs text-slate-500">{event.entityType}{event.entityId ? ` · ${event.entityId}` : ""}{event.ipAddress ? ` · IP ${event.ipAddress}` : ""}</p>
              </div>
              <time className="text-xs text-slate-500">{event.createdAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</time>
            </div>
            {event.metadata ? (
              <details className="mt-4 rounded-xl bg-ivory/70 p-3">
                <summary className="cursor-pointer text-xs font-bold text-midnight">View recorded risk signals</summary>
                <pre className="mt-3 overflow-x-auto whitespace-pre-wrap break-words text-xs leading-5 text-slate-700">{JSON.stringify(event.metadata, null, 2)}</pre>
              </details>
            ) : null}
          </article>
        )) : (
          <div className="rounded-2xl border border-dashed border-midnight/20 bg-white p-8 text-sm text-slate-600">No fraud or safety signals have been recorded yet.</div>
        )}
      </section>
    </DashboardHome>
  );
}
