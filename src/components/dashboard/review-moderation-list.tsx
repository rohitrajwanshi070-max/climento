"use client";

import { useActionState } from "react";
import { Check, Star, X } from "lucide-react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { moderateBookingReviewAction } from "@/features/reviews/actions";

type PendingReview = {
  id: string; rating: number; title: string | null; body: string; createdAt: Date;
  customer: { user: { name: string; email: string } };
  booking: { reference: string; service: { title: string } };
  provider: { displayName: string } | null;
  agency: { name: string } | null;
};

function ReviewDecision({ review, decision }: { review: PendingReview; decision: "PUBLISH" | "REJECT" }) {
  const [state, action] = useActionState(moderateBookingReviewAction, initialFormState);
  return <form action={action} className="mt-4 flex flex-wrap items-end gap-3">
    <input type="hidden" name="reviewId" value={review.id} /><input type="hidden" name="decision" value={decision} />
    <div className="min-w-[220px] flex-1"><label htmlFor={`note-${review.id}-${decision}`} className="mb-1 block text-xs font-semibold text-slate-600">Internal moderation note (required when rejecting)</label><input id={`note-${review.id}-${decision}`} name="moderationNote" maxLength={500} placeholder="Reason or moderation note" className="h-10 w-full rounded-lg border border-midnight/15 px-3 text-sm" /></div>
    <SubmitButton pendingLabel="Saving..."><span className="inline-flex items-center gap-2">{decision === "PUBLISH" ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}{decision === "PUBLISH" ? "Publish" : "Reject"}</span></SubmitButton>
    {state.fieldErrors?.moderationNote ? <p role="alert" className="w-full text-sm text-rose-700">{state.fieldErrors.moderationNote}</p> : null}
    {state.error ? <div className="w-full"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
    {state.success ? <div className="w-full"><FormAlert tone="success">{state.success}</FormAlert></div> : null}
  </form>;
}

export function ReviewModerationList({ reviews }: { reviews: PendingReview[] }) {
  if (!reviews.length) return <section className="mt-10 rounded-3xl border border-midnight/10 bg-white p-8"><p className="font-semibold text-midnight">No reviews are waiting for moderation.</p></section>;
  return <div className="mt-10 space-y-5">{reviews.map((review) => <article key={review.id} className="rounded-3xl border border-midnight/10 bg-white p-6 shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-peach-deep">{review.booking.reference} · {review.booking.service.title}</p><h2 className="mt-2 font-display text-xl font-extrabold text-midnight">{review.title || "Customer review"}</h2></div><span className="inline-flex items-center gap-1 text-sm font-bold text-amber-600"><Star className="h-4 w-4 fill-current" /> {review.rating}/5</span></div>
    <p className="mt-3 whitespace-pre-wrap text-sm leading-7 text-slate-700">{review.body}</p>
    <div className="mt-4 border-t border-midnight/10 pt-4 text-xs leading-6 text-slate-500"><p>Customer: {review.customer.user.name} · {review.customer.user.email}</p><p>Professional: {review.provider?.displayName ?? review.agency?.name ?? "Unknown listing"}</p><p>Submitted: {new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" }).format(review.createdAt)}</p></div>
    <ReviewDecision review={review} decision="PUBLISH" /><ReviewDecision review={review} decision="REJECT" />
  </article>)}</div>;
}
