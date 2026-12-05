"use client";

import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { issueAdminRefundAction, retryAdminPaymentWebhookAction } from "@/features/payments/actions";
import { parseRupees, toDecimalString } from "@/lib/money";

type ReconciliationOverviewProps = { checked: number; issues: { paymentId: string; code: string }[] };

function ReconciliationOverview({ checked, issues }: ReconciliationOverviewProps) {
  return (
    <section className="mb-8 rounded-2xl border border-midnight/10 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><h2 className="font-display text-lg font-extrabold text-midnight">Payment ledger reconciliation</h2><p className="mt-1 text-sm text-slate-600">Read-only checks across captured payments, processed refunds and double-entry ledger postings.</p></div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${issues.length ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800"}`}>{issues.length} exceptions</span>
      </div>
      <p className="mt-3 text-sm text-slate-600">Checked {checked} recent payment record(s). This report does not contact Razorpay or move funds.</p>
      {issues.length ? <div className="mt-4 space-y-2">{issues.map((issue, index) => <div key={issue.paymentId + issue.code + index} className="rounded-xl border border-rose-200 bg-rose-50 p-3"><p className="text-sm font-bold text-rose-900">{issue.code.replaceAll("_", " ")}</p><p className="mt-1 break-all font-mono text-xs text-rose-800">Payment: {issue.paymentId}</p></div>)}</div> : <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">No inconsistencies found in this sample.</p>}
    </section>
  );
}


type LedgerIntegrityProps = {
  checked: number;
  issues: { transactionId: string; source: string; code: string }[];
};

function LedgerIntegrityOverview({ checked, issues }: LedgerIntegrityProps) {
  return (
    <section className="mb-8 rounded-2xl border border-midnight/10 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-extrabold text-midnight">Double-entry journal integrity</h2>
          <p className="mt-1 text-sm text-slate-600">Checks debit/credit equality, positive amounts, INR consistency and duplicate source references.</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${issues.length ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800"}`}>{issues.length} exceptions</span>
      </div>
      <p className="mt-3 text-sm text-slate-600">Checked {checked} latest journal transaction(s). This is an internal consistency sample, not bank or Razorpay settlement reconciliation.</p>
      {issues.length ? (
        <div className="mt-4 space-y-2">
          {issues.slice(0, 50).map((issue, index) => (
            <div key={issue.transactionId + issue.code + index} className="rounded-xl border border-rose-200 bg-rose-50 p-3">
              <p className="text-sm font-bold text-rose-900">{issue.code.replaceAll("_", " ")}</p>
              <p className="mt-1 break-all font-mono text-xs text-rose-800">{issue.source} · Journal {issue.transactionId}</p>
            </div>
          ))}
          {issues.length > 50 ? <p className="text-xs text-slate-500">Showing first 50 of {issues.length} exceptions.</p> : null}
        </div>
      ) : <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">No journal inconsistencies found in this sample.</p>}
    </section>
  );
}

type PaymentRow = {
  id: string; gatewayOrderId: string; gatewayPaymentId: string | null; status: string; kind: string;
  amount: string; amountRefunded: string; currency: string; createdAt: Date; capturedAt: Date | null;
  booking: { id: string; reference: string; status: string; customer: { user: { name: string; email: string } }; provider: { displayName: string } | null; agency: { name: string } | null };
  refunds: { id: string; amount: string; status: string; reason: string | null; createdAt: Date }[];
};

function rupees(value: string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value));
}

function RefundForm({ payment }: { payment: PaymentRow }) {
  const [state, action] = useActionState(issueAdminRefundAction, initialFormState);
  const remaining = toDecimalString(parseRupees(payment.amount) - parseRupees(payment.amountRefunded));
  return (
    <form action={action} className="mt-3 rounded-xl border border-rose-100 bg-rose-50/50 p-3">
      <input type="hidden" name="paymentId" value={payment.id} />
      <label className="block text-xs font-bold text-midnight" htmlFor={`refund-amount-${payment.id}`}>Refund amount (INR)</label>
      <input id={`refund-amount-${payment.id}`} name="amount" type="number" inputMode="decimal" min="0.01" max={remaining} step="0.01" defaultValue={remaining} required className="mt-2 w-full rounded-lg border border-midnight/15 bg-white px-3 py-2 text-sm text-midnight" />
      {state.fieldErrors?.amount ? <p className="mt-1 text-xs text-rose-700">{state.fieldErrors.amount}</p> : null}
      <label className="mt-3 block text-xs font-bold text-midnight" htmlFor={`refund-${payment.id}`}>Reason for this refund</label>
      <input id={`refund-${payment.id}`} name="reason" required minLength={10} maxLength={200} placeholder="Explain why this refund is approved" className="mt-2 w-full rounded-lg border border-midnight/15 bg-white px-3 py-2 text-sm text-midnight" />
      {state.fieldErrors?.reason ? <p className="mt-1 text-xs text-rose-700">{state.fieldErrors.reason}</p> : null}
      {state.error ? <div className="mt-2"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
      {state.success ? <div className="mt-2"><FormAlert tone="success">{state.success}</FormAlert></div> : null}
      <SubmitButton pendingLabel="Sending refund...">Request refund (max {rupees(remaining)})</SubmitButton>
    </form>
  );
}

type RefundExceptionRow = {
  id: string;
  paymentId: string;
  bookingId: string;
  amount: string;
  status: string;
  gatewayRefundId: string | null;
  reason: string | null;
  createdAt: Date;
  updatedAt: Date;
  booking: { reference: string };
  state: "STALE" | "NEEDS_REVIEW";
};

function RefundExceptionOverview({ refunds }: { refunds: RefundExceptionRow[] }) {
  return (
    <section className="mb-8 rounded-2xl border border-amber-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-extrabold text-midnight">Refund exception queue</h2>
          <p className="mt-1 text-sm text-slate-600">Pending or processing refunds older than 15 minutes. Verify the Razorpay dashboard before retrying or creating another refund.</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${refunds.length ? "bg-rose-100 text-rose-800" : "bg-emerald-100 text-emerald-800"}`}>{refunds.length} needs attention</span>
      </div>
      {!refunds.length ? <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">No stale refund reservations found.</p> : (
        <div className="mt-4 space-y-3">
          {refunds.map((refund) => (
            <article key={refund.id} className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-midnight">{refund.booking.reference} · {rupees(refund.amount)}</p>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${refund.state === "NEEDS_REVIEW" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"}`}>{refund.state.replaceAll("_", " ")}</span>
              </div>
              <p className="mt-1 text-xs text-slate-600">Status: {refund.status} · Last updated {new Date(refund.updatedAt).toLocaleString("en-IN")}</p>
              <p className="mt-1 break-all font-mono text-[11px] text-slate-500">Refund record: {refund.id} · Payment: {refund.paymentId}</p>
              <p className="mt-1 break-all font-mono text-[11px] text-slate-500">Gateway refund: {refund.gatewayRefundId ?? "Not linked in Climento"}</p>
              {refund.reason ? <p className="mt-2 text-xs text-slate-600">Reason: {refund.reason}</p> : null}
              <p className="mt-2 text-xs font-semibold text-rose-800">Do not issue a second refund until the first request is checked in Razorpay.</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}


type ProcessedWebhookEventRow = {
  id: string;
  eventId: string;
  eventType: string;
  receivedAt: Date;
  processedAt: Date | null;
};

function ProcessedWebhookHistory({ events }: { events: ProcessedWebhookEventRow[] }) {
  return (
    <section className="mb-8 rounded-2xl border border-midnight/10 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-extrabold text-midnight">Recent processed webhook history</h2>
          <p className="mt-1 text-sm text-slate-600">Latest successfully acknowledged Razorpay events, including failed payment attempts. Payloads and signatures remain private.</p>
        </div>
        <span className="rounded-full bg-ivory px-3 py-1 text-xs font-bold text-midnight">{events.length} completed</span>
      </div>
      {!events.length ? <p className="mt-4 rounded-xl bg-ivory p-3 text-sm text-slate-600">No processed webhook events yet.</p> : (
        <div className="mt-4 space-y-2">
          {events.map((event) => (
            <article key={event.id} className="rounded-xl border border-midnight/10 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-midnight">{event.eventType}</p>
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-extrabold text-emerald-800">PROCESSED</span>
              </div>
              <p className="mt-1 break-all font-mono text-[11px] text-slate-500">Event: {event.eventId}</p>
              <p className="mt-1 text-xs text-slate-500">Received {new Date(event.receivedAt).toLocaleString("en-IN")} · Completed {event.processedAt ? new Date(event.processedAt).toLocaleString("en-IN") : "—"}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

type WebhookEventRow = {
  id: string;
  eventId: string;
  eventType: string;
  receivedAt: Date;
  processingAt: Date | null;
  error: string | null;
  state: "FAILED" | "STALE" | "PROCESSING" | "RECEIVED";
};

function WebhookRetryForm({ event }: { event: WebhookEventRow }) {
  const [state, action] = useActionState(retryAdminPaymentWebhookAction, initialFormState);
  return (
    <form action={action} className="mt-3 border-t border-midnight/10 pt-3">
      <input type="hidden" name="eventRecordId" value={event.id} />
      <p className="text-xs text-slate-600">Manual retry uses the original stored signed event. It cannot change its payment amount, destination or payload.</p>
      {state.error ? <div className="mt-2"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
      {state.success ? <div className="mt-2"><FormAlert tone="success">{state.success}</FormAlert></div> : null}
      <SubmitButton pendingLabel="Retrying webhook...">Retry failed event</SubmitButton>
    </form>
  );
}

function WebhookEventOverview({ events }: { events: WebhookEventRow[] }) {
  return (
    <section className="mb-8 rounded-2xl border border-midnight/10 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-extrabold text-midnight">Webhook delivery monitor</h2>
          <p className="mt-1 text-sm text-slate-600">Unprocessed signed Razorpay events only. Gateway payloads and secrets are never displayed here.</p>
        </div>
        <span className="rounded-full bg-ivory px-3 py-1 text-xs font-bold text-midnight">{events.length} pending</span>
      </div>
      {!events.length ? <p className="mt-4 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">No pending webhook events. Recent deliveries are processed.</p> : (
        <div className="mt-4 space-y-3">
          {events.map((event) => (
            <article key={event.id} className="rounded-xl border border-midnight/10 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-bold text-midnight">{event.eventType}</p>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold ${event.state === "FAILED" || event.state === "STALE" ? "bg-rose-100 text-rose-800" : "bg-amber-100 text-amber-800"}`}>{event.state}</span>
              </div>
              <p className="mt-1 break-all font-mono text-[11px] text-slate-500">Event: {event.eventId}</p>
              <p className="mt-1 text-xs text-slate-500">Received {new Date(event.receivedAt).toLocaleString("en-IN")}{event.processingAt ? ` · Last claimed ${new Date(event.processingAt).toLocaleString("en-IN")}` : ""}</p>
              {event.error ? <p className="mt-2 rounded-lg bg-rose-50 p-2 text-xs text-rose-800">{event.error}</p> : null}
              {event.state === "FAILED" || event.state === "STALE" ? <WebhookRetryForm event={event} /> : null}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

export function AdminPaymentOverview({ payments, webhookEvents, webhookHistory, refundExceptions, reconciliation, ledgerIntegrity }: { payments: PaymentRow[]; webhookEvents: WebhookEventRow[]; webhookHistory: ProcessedWebhookEventRow[]; refundExceptions: RefundExceptionRow[]; reconciliation: { checked: number; issues: { paymentId: string; code: string }[] }; ledgerIntegrity: LedgerIntegrityProps }) {
  return (
    <div className="mt-8">
      <ReconciliationOverview checked={reconciliation.checked} issues={reconciliation.issues} />
      <LedgerIntegrityOverview checked={ledgerIntegrity.checked} issues={ledgerIntegrity.issues} />
      <RefundExceptionOverview refunds={refundExceptions} />
      <WebhookEventOverview events={webhookEvents} />
      <ProcessedWebhookHistory events={webhookHistory} />
      {!payments.length ? <div className="rounded-2xl border border-midnight/10 bg-white p-8 text-sm text-slate-600">No payment records yet. Accepted bookings will appear here after a customer starts checkout.</div> : (
      <div className="space-y-4">
      {payments.map((payment) => (
        <article key={payment.id} className="rounded-2xl border border-midnight/10 bg-white p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="text-xs font-extrabold uppercase tracking-wide text-peach-deep">{payment.booking.reference} · {payment.kind}</p><h2 className="mt-1 font-display text-lg font-extrabold text-midnight">{rupees(payment.amount)}</h2><p className="mt-1 text-sm text-slate-600">{payment.booking.customer.user.name} · {payment.booking.customer.user.email}</p><p className="mt-1 text-xs text-slate-500">{payment.booking.provider?.displayName ?? payment.booking.agency?.name ?? "Professional"} · {payment.booking.status.replaceAll("_", " ")}</p></div>
            <span className="rounded-full bg-ivory px-3 py-1.5 text-xs font-extrabold text-midnight">{payment.status.replaceAll("_", " ")}</span>
          </div>
          <dl className="mt-4 grid gap-3 border-t border-midnight/10 pt-4 text-sm sm:grid-cols-3">
            <div><dt className="text-xs text-slate-500">Razorpay order</dt><dd className="mt-1 break-all font-mono text-xs text-midnight">{payment.gatewayOrderId}</dd></div>
            <div><dt className="text-xs text-slate-500">Razorpay payment</dt><dd className="mt-1 break-all font-mono text-xs text-midnight">{payment.gatewayPaymentId ?? "Not captured"}</dd></div>
            <div><dt className="text-xs text-slate-500">Refunded</dt><dd className="mt-1 font-semibold text-midnight">{rupees(payment.amountRefunded)}</dd></div>
          </dl>
          {payment.refunds.length ? <div className="mt-4 space-y-2 border-t border-midnight/10 pt-3"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Refund history</p>{payment.refunds.map((refund) => <p key={refund.id} className="text-sm text-slate-600">{rupees(refund.amount)} · {refund.status} · {refund.reason || "No reason"}</p>)}</div> : null}
          {["CAPTURED", "PARTIALLY_REFUNDED"].includes(payment.status) && Number(payment.amountRefunded) < Number(payment.amount) ? <RefundForm payment={payment} /> : null}
        </article>
      ))}
      </div>
      )}
    </div>
  );
}
