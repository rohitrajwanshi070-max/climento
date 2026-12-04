"use client";

import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { addDisputeMessageAction, updateDisputeAction, reconcileDisputeFinancialsAction } from "@/features/disputes/actions";
import { DisputeEvidenceList, DisputeEvidenceUploader, type DisputeEvidenceItem } from "@/components/dashboard/dispute-evidence";

type DisputeItem = {
  id: string;
  reason: string;
  description: string | null;
  status: string;
  attention: "ON_TRACK" | "OVERDUE" | "URGENT" | "RESOLVED";
  ageHours: number;
  resolution: string | null;
  financialReconciledAt: Date | null;
  financialReconciledById: string | null;
  financialReconciliationNote: string | null;
  createdAt: Date;
  messages: { id: string; body: string; evidenceNotes: string | null; createdAt: Date; author: { name: string; role: string } }[];
  evidence: DisputeEvidenceItem[];
  openedBy: { name: string; email: string };
  booking: {
    reference: string;
    status: string;
    totalAmount: string;
    amountPaid: string;
    capturedAmount: string;
    refundedAmount: string;
    payments: { amount: string; amountRefunded: string; status: string }[];
    refunds: { amount: string; status: string; hasGatewayReference: boolean; processedAt: Date | null; createdAt: Date }[];
    service: { title: string };
    provider: { displayName: string } | null;
    agency: { name: string } | null;
    customer: { user: { name: string; email: string } };
  };
};

function DisputeDecisionForm({ dispute }: { dispute: DisputeItem }) {
  const [state, action] = useActionState(updateDisputeAction, initialFormState);
  const isActive = dispute.status === "OPEN" || dispute.status === "UNDER_REVIEW";
  return (
    <form action={action} className="mt-5 space-y-3 rounded-xl bg-ivory p-4">
      <input type="hidden" name="disputeId" value={dispute.id} />
      <label className="block text-xs font-bold uppercase tracking-wide text-slate-500" htmlFor={`dispute-status-${dispute.id}`}>Admin decision</label>
      <select id={`dispute-status-${dispute.id}`} name="status" defaultValue={dispute.status === "OPEN" ? "UNDER_REVIEW" : dispute.status} disabled={!isActive} className="w-full rounded-xl border border-midnight/15 bg-white px-3 py-2.5 text-sm text-midnight">
        <option value="UNDER_REVIEW">Under review</option>
        <option value="RESOLVED_FOR_CUSTOMER">Resolved in customer&apos;s favour</option>
        <option value="RESOLVED_FOR_PROVIDER">Resolved in professional&apos;s favour</option>
        <option value="CLOSED">Close without a decision</option>
      </select>
      <label className="block text-xs font-bold uppercase tracking-wide text-slate-500" htmlFor={`dispute-resolution-${dispute.id}`}>Resolution / admin note</label>
      <textarea id={`dispute-resolution-${dispute.id}`} name="resolution" rows={3} maxLength={3000} defaultValue={dispute.resolution ?? ""} disabled={!isActive} placeholder="Explain the review outcome. A decision or closure note of at least 10 characters is required." className="w-full rounded-xl border border-midnight/15 bg-white px-3 py-2.5 text-sm text-midnight disabled:bg-slate-100" />
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      {state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
      {isActive ? <SubmitButton pendingLabel="Saving decision...">Save dispute decision</SubmitButton> : <p className="text-xs font-semibold text-slate-500">This dispute is no longer active.</p>}
    </form>
  );
}


function AdminDisputeReply({ disputeId }: { disputeId: string }) {
  const [state, action] = useActionState(addDisputeMessageAction, initialFormState);
  return (
    <form action={action} className="mt-4 space-y-3 rounded-xl border border-midnight/10 bg-white p-4">
      <input type="hidden" name="disputeId" value={disputeId} />
      <label htmlFor={`admin-dispute-reply-${disputeId}`} className="block text-xs font-bold uppercase tracking-wide text-slate-500">Official Climento response</label>
      <textarea id={`admin-dispute-reply-${disputeId}`} name="body" rows={3} minLength={20} maxLength={4000} required placeholder="Ask for clarification, explain the review process or share an official update (20–4000 characters)." className="w-full rounded-xl border border-midnight/15 px-3 py-2.5 text-sm text-midnight" />
      <label htmlFor={`admin-dispute-evidence-${disputeId}`} className="block text-xs font-bold uppercase tracking-wide text-slate-500">Evidence / reference notes (optional)</label>
      <textarea id={`admin-dispute-evidence-${disputeId}`} name="evidenceNotes" rows={2} maxLength={4000} placeholder="Record relevant timestamps, references or evidence context." className="w-full rounded-xl border border-midnight/15 px-3 py-2.5 text-sm text-midnight" />
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      {state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
      <SubmitButton pendingLabel="Sending response...">Send official response</SubmitButton>
    </form>
  );
}


function FinancialReconciliationForm({ dispute }: { dispute: DisputeItem }) {
  const [state, action] = useActionState(reconcileDisputeFinancialsAction, initialFormState);
  if (dispute.status !== "RESOLVED_FOR_CUSTOMER") return null;
  if (dispute.financialReconciledAt) {
    return <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm"><p className="font-bold text-emerald-800">Financially reconciled</p><p className="mt-1 text-xs text-emerald-700">{dispute.financialReconciliationNote}</p><p className="mt-1 text-xs text-emerald-700">Payout checks still independently apply.</p></div>;
  }
  return (
    <form action={action} className="mt-4 space-y-3 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
      <input type="hidden" name="disputeId" value={dispute.id} />
      <p className="text-sm font-extrabold text-midnight">Financial reconciliation before payout release</p>
      <p className="text-xs leading-5 text-slate-600">This checks captured payments against confirmed gateway refunds and the booking balance. It does not issue a refund or initiate a payout.</p>
      <textarea name="note" rows={3} minLength={20} maxLength={2000} required placeholder="Record what was checked, the gateway references reviewed and why the financial outcome is reconciled (20–2000 characters)." className="w-full rounded-xl border border-midnight/15 bg-white px-3 py-2.5 text-sm text-midnight" />
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      {state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
      <SubmitButton pendingLabel="Reconciling records...">Reconcile financial records</SubmitButton>
    </form>
  );
}

function attentionLabel(value: DisputeItem["attention"]) {
  if (value === "URGENT") return "Urgent · 72h+";
  if (value === "OVERDUE") return "Needs attention · 24h+";
  if (value === "RESOLVED") return "Resolved";
  return "Within 24h";
}

function label(value: string) {
  return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function AdminDisputeList({ disputes }: { disputes: DisputeItem[] }) {
  if (disputes.length === 0) return <div className="mt-8 rounded-2xl border border-midnight/10 bg-white p-8 text-sm text-slate-600">No booking disputes have been raised.</div>;
  const urgentCount = disputes.filter((item) => item.attention === "URGENT").length;
  const overdueCount = disputes.filter((item) => item.attention === "OVERDUE").length;
  const activeCount = disputes.filter((item) => item.attention !== "RESOLVED").length;
  return (
    <div className="mt-8 space-y-5">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-midnight/10 bg-white p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Active disputes</p><p className="mt-1 text-2xl font-extrabold text-midnight">{activeCount}</p></div>
        <div className="rounded-xl border border-midnight/10 bg-white p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Over 24 hours</p><p className="mt-1 text-2xl font-extrabold text-amber-700">{overdueCount}</p></div>
        <div className="rounded-xl border border-midnight/10 bg-white p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Urgent · 72+ hours</p><p className="mt-1 text-2xl font-extrabold text-red-700">{urgentCount}</p></div>
      </div>
      {disputes.map((dispute) => (
        <article key={dispute.id} className="rounded-2xl border border-midnight/10 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-peach-deep">{dispute.booking.reference} · {label(dispute.status)}</p>
              <p className={`mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-bold ${dispute.attention === "URGENT" ? "bg-red-50 text-red-700" : dispute.attention === "OVERDUE" ? "bg-amber-50 text-amber-800" : dispute.attention === "RESOLVED" ? "bg-slate-100 text-slate-600" : "bg-emerald-50 text-emerald-700"}`}>{attentionLabel(dispute.attention)}{dispute.attention !== "RESOLVED" ? ` · ${dispute.ageHours}h elapsed` : ""}</p>
              <h2 className="mt-2 font-display text-lg font-extrabold text-midnight">{dispute.booking.service.title}</h2>
              <p className="mt-1 text-sm text-slate-600">Professional: {dispute.booking.provider?.displayName ?? dispute.booking.agency?.name ?? "Not available"}</p>
            </div>
            <p className="text-xs text-slate-500">{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(dispute.createdAt)}</p>
          </div>
          <div className="mt-4 grid gap-3 rounded-xl bg-ivory p-4 text-sm sm:grid-cols-2">
            <p><span className="font-bold text-midnight">Customer:</span> {dispute.booking.customer.user.name} · {dispute.booking.customer.user.email}</p>
            <p><span className="font-bold text-midnight">Raised by:</span> {dispute.openedBy.name} · {dispute.openedBy.email}</p>
            <p><span className="font-bold text-midnight">Reason:</span> {label(dispute.reason)}</p>
            <p><span className="font-bold text-midnight">Booking status:</span> {label(dispute.booking.status)}</p>
            <p><span className="font-bold text-midnight">Booking total:</span> ₹{dispute.booking.totalAmount}</p>
            <p><span className="font-bold text-midnight">Amount recorded paid:</span> ₹{dispute.booking.amountPaid}</p>
            <p><span className="font-bold text-midnight">Gateway captured:</span> ₹{dispute.booking.capturedAmount}</p>
            <p><span className="font-bold text-midnight">Gateway refunds confirmed:</span> ₹{dispute.booking.refundedAmount}</p>
          </div>
          <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-700">{dispute.description}</p>
          {dispute.booking.refunds.length > 0 ? (
            <section className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <h3 className="text-sm font-extrabold text-midnight">Refund reconciliation evidence</h3>
              <p className="mt-1 text-xs text-slate-600">Gateway refund records are shown separately from admin dispute decisions. A dispute decision does not itself issue or confirm a refund.</p>
              <div className="mt-3 space-y-2">
                {dispute.booking.refunds.map((refund, index) => (
                  <div key={`${refund.createdAt.toISOString()}-${index}`} className="flex flex-wrap justify-between gap-2 rounded-lg bg-white p-3 text-sm">
                    <span className="font-semibold text-midnight">₹{refund.amount} · {label(refund.status)}</span>
                    <span className="text-xs text-slate-500">{refund.hasGatewayReference ? "Gateway reference recorded" : "No gateway reference"}{refund.processedAt ? ` · Processed ${new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeZone: "Asia/Kolkata" }).format(refund.processedAt)}` : ""}</span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
          <section className="mt-5 rounded-xl border border-midnight/10 p-4"><h3 className="text-sm font-extrabold text-midnight">Private evidence files</h3><DisputeEvidenceList evidence={dispute.evidence}/>{dispute.status === "OPEN" || dispute.status === "UNDER_REVIEW" ? <DisputeEvidenceUploader disputeId={dispute.id}/> : null}</section>
          {dispute.messages.length > 0 ? (
            <section className="mt-5 space-y-3">
              <h3 className="text-sm font-extrabold text-midnight">Party responses & evidence notes</h3>
              {dispute.messages.map((message) => (
                <div key={message.id} className="rounded-xl border border-midnight/10 p-4">
                  <p className="text-xs font-bold text-slate-500">{message.author.name} · {label(message.author.role)} · {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(message.createdAt)}</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{message.body}</p>
                  {message.evidenceNotes ? <p className="mt-2 whitespace-pre-wrap rounded-lg bg-ivory p-3 text-sm text-slate-600"><strong>Evidence notes:</strong> {message.evidenceNotes}</p> : null}
                </div>
              ))}
            </section>
          ) : null}
          {dispute.status === "OPEN" || dispute.status === "UNDER_REVIEW" ? <AdminDisputeReply disputeId={dispute.id} /> : null}
          <DisputeDecisionForm dispute={dispute} />
          <FinancialReconciliationForm dispute={dispute} />
        </article>
      ))}
    </div>
  );
}
