"use client";

import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { addDisputeMessageAction, updateDisputeAction } from "@/features/disputes/actions";

type DisputeItem = {
  id: string;
  reason: string;
  description: string | null;
  status: string;
  resolution: string | null;
  createdAt: Date;
  messages: { id: string; body: string; evidenceNotes: string | null; createdAt: Date; author: { name: string; role: string } }[];
  openedBy: { name: string; email: string };
  booking: {
    reference: string;
    status: string;
    totalAmount: string;
    amountPaid: string;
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
      <textarea id={`dispute-resolution-${dispute.id}`} name="resolution" rows={3} maxLength={3000} defaultValue={dispute.resolution ?? ""} disabled={!isActive} placeholder="Explain the review outcome. A note of at least 10 characters is required for a resolution." className="w-full rounded-xl border border-midnight/15 bg-white px-3 py-2.5 text-sm text-midnight disabled:bg-slate-100" />
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      {state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
      {isActive ? <SubmitButton pendingLabel="Saving decision...">Save dispute decision</SubmitButton> : <p className="text-xs font-semibold text-slate-500">This dispute is no longer active.</p>}
    </form>
  );
}


function DisputeResponseForm({ disputeId }: { disputeId: string }) {
  const [state, action] = useActionState(addDisputeMessageAction, initialFormState);
  return (
    <form action={action} className="mt-4 space-y-3 rounded-xl border border-midnight/10 p-4">
      <input type="hidden" name="disputeId" value={disputeId} />
      <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Add party response / evidence notes</p>
      <textarea name="body" rows={3} minLength={20} maxLength={4000} required placeholder="Write your response with relevant facts (20–4000 characters)." className="w-full rounded-xl border border-midnight/15 bg-white px-3 py-2.5 text-sm text-midnight" />
      <textarea name="evidenceNotes" rows={2} maxLength={4000} placeholder="Evidence references or details (e.g. delivery date, agreed package, message timestamps). Do not paste passwords or payment credentials." className="w-full rounded-xl border border-midnight/15 bg-white px-3 py-2.5 text-sm text-midnight" />
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      {state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
      <SubmitButton pendingLabel="Adding response...">Add response</SubmitButton>
    </form>
  );
}

function label(value: string) {
  return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function AdminDisputeList({ disputes }: { disputes: DisputeItem[] }) {
  if (disputes.length === 0) return <div className="mt-8 rounded-2xl border border-midnight/10 bg-white p-8 text-sm text-slate-600">No booking disputes have been raised.</div>;
  return (
    <div className="mt-8 space-y-5">
      {disputes.map((dispute) => (
        <article key={dispute.id} className="rounded-2xl border border-midnight/10 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wide text-peach-deep">{dispute.booking.reference} · {label(dispute.status)}</p>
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
          </div>
          <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-700">{dispute.description}</p>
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
          <DisputeResponseForm disputeId={dispute.id} />
          <DisputeDecisionForm dispute={dispute} />
        </article>
      ))}
    </div>
  );
}
