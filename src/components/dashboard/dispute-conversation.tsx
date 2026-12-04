"use client";

import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { addDisputeMessageAction } from "@/features/disputes/actions";
import { DisputeEvidenceList, DisputeEvidenceUploader, type DisputeEvidenceItem } from "@/components/dashboard/dispute-evidence";

type DisputeMessage = {
  id: string;
  body: string;
  evidenceNotes: string | null;
  createdAt: Date;
  author: { name: string; role: string };
};

type Dispute = {
  id: string;
  reason: string;
  description: string | null;
  status: string;
  resolution: string | null;
  createdAt: Date;
  messages: DisputeMessage[];
  evidence?: DisputeEvidenceItem[];
};

function label(value: string) {
  return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function dateTime(value: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(value);
}

function ResponseForm({ disputeId }: { disputeId: string }) {
  const [state, action] = useActionState(addDisputeMessageAction, initialFormState);
  return (
    <form action={action} className="mt-4 space-y-3 rounded-xl border border-midnight/10 bg-white p-4">
      <input type="hidden" name="disputeId" value={disputeId} />
      <label className="block text-xs font-bold uppercase tracking-wide text-slate-500" htmlFor={`dispute-response-${disputeId}`}>Your response</label>
      <textarea id={`dispute-response-${disputeId}`} name="body" rows={3} minLength={20} maxLength={4000} required placeholder="Explain the relevant facts clearly (20–4000 characters)." className="w-full rounded-xl border border-midnight/15 bg-white px-3 py-2.5 text-sm text-midnight" />
      <label className="block text-xs font-bold uppercase tracking-wide text-slate-500" htmlFor={`dispute-evidence-${disputeId}`}>Evidence notes (optional)</label>
      <textarea id={`dispute-evidence-${disputeId}`} name="evidenceNotes" rows={2} maxLength={4000} placeholder="Add dates, package details, message timestamps or other evidence references. File uploads are not enabled yet." className="w-full rounded-xl border border-midnight/15 bg-white px-3 py-2.5 text-sm text-midnight" />
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      {state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
      <SubmitButton pendingLabel="Adding response...">Add response</SubmitButton>
    </form>
  );
}

export function DisputeConversation({ disputes }: { disputes: Dispute[] }) {
  if (!disputes.length) return null;
  return (
    <section className="rounded-2xl border border-amber-200 bg-white p-5 sm:p-6">
      <h2 className="font-display text-lg font-extrabold text-midnight">Booking disputes & responses</h2>
      <div className="mt-4 space-y-5">
        {disputes.map((dispute) => {
          const active = dispute.status === "OPEN" || dispute.status === "UNDER_REVIEW";
          return (
            <article key={dispute.id} className="border-t border-midnight/10 pt-4 first:border-0 first:pt-0">
              <p className="text-xs font-extrabold uppercase tracking-wide text-peach-deep">{label(dispute.reason)} · {label(dispute.status)}</p>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{dispute.description}</p>
              <p className="mt-2 text-xs text-slate-500">Opened {dateTime(dispute.createdAt)}</p>
              {dispute.messages.length ? (
                <div className="mt-4 space-y-3">
                  <h3 className="text-sm font-bold text-midnight">Conversation</h3>
                  {dispute.messages.map((message) => (
                    <div key={message.id} className="rounded-xl bg-ivory p-4">
                      <p className="text-xs font-bold text-slate-500">{message.author.name} · {label(message.author.role)} · {dateTime(message.createdAt)}</p>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{message.body}</p>
                      {message.evidenceNotes ? <p className="mt-2 whitespace-pre-wrap rounded-lg border border-midnight/10 bg-white p-3 text-sm text-slate-600"><strong>Evidence notes:</strong> {message.evidenceNotes}</p> : null}
                    </div>
                  ))}
                </div>
              ) : <p className="mt-3 text-sm text-slate-500">No responses have been added yet.</p>}
              {dispute.resolution ? <div className="mt-3 rounded-xl bg-emerald-50 p-3"><p className="text-xs font-bold uppercase tracking-wide text-emerald-800">Climento decision</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-emerald-950">{dispute.resolution}</p></div> : null}
              <div className="mt-4 rounded-xl bg-ivory p-4"><h3 className="text-sm font-bold text-midnight">Evidence files</h3><DisputeEvidenceList evidence={dispute.evidence ?? []}/>{active ? <DisputeEvidenceUploader disputeId={dispute.id}/> : null}</div>
              {active ? <ResponseForm disputeId={dispute.id} /> : <p className="mt-3 text-xs font-semibold text-slate-500">This dispute is closed for new responses.</p>}
            </article>
          );
        })}
      </div>
    </section>
  );
}
