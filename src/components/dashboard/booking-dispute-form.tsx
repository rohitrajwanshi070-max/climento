"use client";

import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { openBookingDisputeAction } from "@/features/disputes/actions";

export function BookingDisputeForm({ bookingId }: { bookingId: string }) {
  const [state, action] = useActionState(openBookingDisputeAction, initialFormState);
  return (
    <section className="rounded-2xl border border-amber-200 bg-white p-5 sm:p-6">
      <h2 className="font-display text-lg font-extrabold text-midnight">Raise a booking dispute</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">If something went wrong with delivery, quality or the agreed service, explain the issue. Climento support will review it. A dispute submission does not automatically issue a refund.</p>
      {state.error ? <div className="mt-4"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
      {state.success ? <div className="mt-4"><FormAlert tone="success">{state.success}</FormAlert></div> : null}
      <form action={action} className="mt-4 space-y-3">
        <input type="hidden" name="bookingId" value={bookingId} />
        <label htmlFor="dispute-reason" className="block text-sm font-semibold text-midnight">What is the issue?</label>
        <select id="dispute-reason" name="reason" required defaultValue="QUALITY_ISSUE" className="w-full rounded-xl border border-midnight/15 bg-white px-4 py-3 text-sm text-midnight">
          <option value="DELIVERY_DELAY">Photo/video delivery is delayed</option>
          <option value="MISSING_DELIVERABLES">Some photos/videos are missing</option>
          <option value="QUALITY_ISSUE">Photo/video quality issue</option>
          <option value="SERVICE_NOT_PROVIDED">Agreed service was not provided</option>
          <option value="BOOKING_OR_PAYMENT">Booking or payment issue</option>
          <option value="OTHER">Other issue</option>
        </select>
        <label htmlFor="dispute-description" className="block text-sm font-semibold text-midnight">Describe what happened</label>
        <textarea id="dispute-description" name="description" required minLength={20} maxLength={4000} rows={5} placeholder="Include relevant dates, what was agreed and what went wrong (at least 20 characters)." className="w-full rounded-xl border border-midnight/15 bg-white px-4 py-3 text-sm leading-6 text-midnight outline-none focus:border-peach-deep focus:ring-2 focus:ring-peach/40" />
        {state.fieldErrors?.description ? <p className="text-sm text-rose-700">{state.fieldErrors.description}</p> : null}
        <SubmitButton pendingLabel="Submitting dispute...">Submit dispute</SubmitButton>
      </form>
    </section>
  );
}
