"use client";

import { useActionState } from "react";
import { Star } from "lucide-react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { submitBookingReviewAction } from "@/features/reviews/actions";

export function BookingReviewForm({ bookingId }: { bookingId: string }) {
  const [state, action] = useActionState(submitBookingReviewAction, initialFormState);
  return (
    <section className="rounded-2xl border border-midnight/10 bg-white p-6 sm:p-7">
      <div className="flex items-center gap-2"><Star className="h-5 w-5 fill-peach text-peach-deep" aria-hidden="true" /><h2 className="font-display text-xl font-extrabold text-midnight">Rate your experience</h2></div>
      <p className="mt-2 text-sm leading-6 text-slate-600">Your feedback helps other customers choose a creative professional. Reviews are checked before appearing publicly.</p>
      {state.error ? <div className="mt-4"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
      {state.success ? <div className="mt-4"><FormAlert tone="success">{state.success}</FormAlert></div> : null}
      <form action={action} className="mt-5 space-y-4">
        <input type="hidden" name="bookingId" value={bookingId} />
        <div><label htmlFor="review-rating" className="mb-2 block text-sm font-semibold text-midnight">Your rating</label><select id="review-rating" name="rating" required defaultValue="5" className="h-12 w-full rounded-xl border border-midnight/15 bg-white px-3 text-sm text-midnight"><option value="5">★★★★★ — Excellent</option><option value="4">★★★★☆ — Very good</option><option value="3">★★★☆☆ — Good</option><option value="2">★★☆☆☆ — Fair</option><option value="1">★☆☆☆☆ — Poor</option></select>{state.fieldErrors?.rating ? <p className="mt-1 text-sm text-rose-700">{state.fieldErrors.rating}</p> : null}</div>
        <div><label htmlFor="review-title" className="mb-2 block text-sm font-semibold text-midnight">Review title (optional)</label><input id="review-title" name="title" maxLength={100} placeholder="A short headline for your experience" className="h-12 w-full rounded-xl border border-midnight/15 px-4 text-sm outline-none focus:border-peach-deep focus:ring-2 focus:ring-peach/30" /></div>
        <div><label htmlFor="review-body" className="mb-2 block text-sm font-semibold text-midnight">Your experience</label><textarea id="review-body" name="body" required minLength={20} maxLength={3000} rows={4} placeholder="Share what went well and what future customers should know..." className="w-full rounded-xl border border-midnight/15 px-4 py-3 text-sm outline-none focus:border-peach-deep focus:ring-2 focus:ring-peach/30" />{state.fieldErrors?.body ? <p className="mt-1 text-sm text-rose-700">{state.fieldErrors.body}</p> : null}</div>
        <SubmitButton pendingLabel="Submitting review...">Submit review</SubmitButton>
      </form>
    </section>
  );
}
