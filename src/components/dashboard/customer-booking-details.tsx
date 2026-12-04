"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeft, CalendarDays, CheckCircle2, Clock3, Phone, ReceiptText } from "lucide-react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { cancelCustomerBookingAction } from "@/features/bookings/customer-cancellation-actions";
import { requestCustomerRescheduleAction } from "@/features/bookings/reschedule-actions";
import { BookingReviewForm } from "@/components/dashboard/booking-review-form";
import { BookingDisputeForm } from "@/components/dashboard/booking-dispute-form";
import { DisputeConversation } from "@/components/dashboard/dispute-conversation";
import { RazorpayCheckout } from "@/components/dashboard/razorpay-checkout";

type BookingDetails = {
  id: string;
  reference: string;
  status: string;
  eventName: string | null;
  eventNotes: string | null;
  guestCount: number | null;
  startAt: Date;
  endAt: Date;
  venueName: string | null;
  venueAddress: string | null;
  totalAmount: string;
  depositAmount: string;
  amountPaid: string;
  currency: string;
  cancellationReason: string | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  service: { title: string };
  servicePackage: { name: string };
  review: { id: string; rating: number; title: string | null; body: string; status: string; createdAt: Date } | null;
  canReview: boolean;
  canOpenDispute: boolean;
  disputes: { id: string; reason: string; description: string | null; status: string; resolution: string | null; createdAt: Date; updatedAt: Date; messages: { id: string; body: string; evidenceNotes: string | null; createdAt: Date; author: { name: string; role: string } }[] }[];
  payments: { id: string; status: string; amount: string; kind: string; createdAt: Date; refunds: { id: string; amount: string; status: string; reason: string | null; createdAt: Date }[] }[];
  history: { id: string; fromStatus: string | null; toStatus: string; note: string | null; createdAt: Date }[];
  canCancel: boolean;
  canReschedule: boolean;
  availableRescheduleSlots: { id: string; startsAt: Date; endsAt: Date }[];
  latestRescheduleRequest: { id: string; status: string; proposedStartAt: Date; proposedEndAt: Date; message: string | null; createdAt: Date } | null;
  professionalName: string;
  professionalSlug: string | null;
  professionalPhone: string | null;
};

function dateTime(value: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(value);
}

function dateOnly(value: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  }).format(value);
}

function money(value: string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value));
}

function statusLabel(status: string) {
  return status.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusTone(status: string) {
  if (status === "COMPLETED" || status === "CONFIRMED") return "bg-emerald-50 text-emerald-700";
  if (status === "CANCELLED" || status === "REJECTED" || status === "REFUNDED") return "bg-rose-50 text-rose-700";
  if (status === "DISPUTED" || status === "REFUND_PENDING") return "bg-amber-50 text-amber-800";
  return "bg-sky-50 text-sky-700";
}

function RescheduleForm({ booking }: { booking: BookingDetails }) {
  const [state, action] = useActionState(requestCustomerRescheduleAction, initialFormState);
  return (
    <section className="rounded-2xl border border-midnight/10 bg-white p-5 sm:p-6">
      <h2 className="font-display text-lg font-extrabold text-midnight">Request a different date or time</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">Choose another available slot. Your current booking remains reserved until the professional approves the change.</p>
      {state.error ? <div className="mt-4"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
      {state.success ? <div className="mt-4"><FormAlert tone="success">{state.success}</FormAlert></div> : null}
      <form action={action} className="mt-4 space-y-3">
        <input type="hidden" name="bookingId" value={booking.id} />
        <label htmlFor="reschedule-slot" className="block text-sm font-semibold text-midnight">Available new time</label>
        <select id="reschedule-slot" name="availabilitySlotId" required defaultValue="" className="w-full rounded-xl border border-midnight/15 bg-white px-4 py-3 text-sm text-midnight outline-none focus:border-peach-deep focus:ring-2 focus:ring-peach/40">
          <option value="" disabled>Choose an available slot</option>
          {booking.availableRescheduleSlots.map((slot) => <option key={slot.id} value={slot.id}>{dateTime(slot.startsAt)} – {dateTime(slot.endsAt)}</option>)}
        </select>
        {state.fieldErrors?.availabilitySlotId ? <p className="text-sm text-rose-700">{state.fieldErrors.availabilitySlotId}</p> : null}
        <label htmlFor="reschedule-message" className="block text-sm font-semibold text-midnight">Message (optional)</label>
        <textarea id="reschedule-message" name="message" rows={2} maxLength={500} placeholder="Add a short note for the professional" className="w-full rounded-xl border border-midnight/15 px-4 py-3 text-sm text-midnight outline-none focus:border-peach-deep focus:ring-2 focus:ring-peach/40" />
        <SubmitButton pendingLabel="Sending request...">Send reschedule request</SubmitButton>
      </form>
    </section>
  );
}

function CancellationForm({ booking }: { booking: BookingDetails }) {
  const [state, action] = useActionState(cancelCustomerBookingAction, initialFormState);

  return (
    <section className="rounded-2xl border border-rose-200 bg-white p-5 sm:p-6">
      <h2 className="font-display text-lg font-extrabold text-midnight">Cancel this booking</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Cancelling an accepted booking releases the professional&apos;s reserved time. This action cannot be undone from your account.
      </p>
      {state.error ? <div className="mt-4"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
      {state.success ? <div className="mt-4"><FormAlert tone="success">{state.success}</FormAlert></div> : null}
      <form action={action} className="mt-4 space-y-3">
        <input type="hidden" name="bookingId" value={booking.id} />
        <label htmlFor="cancellation-reason" className="block text-sm font-semibold text-midnight">Reason for cancellation</label>
        <textarea
          id="cancellation-reason"
          name="reason"
          required
          minLength={10}
          maxLength={500}
          rows={3}
          placeholder="Please tell us why you need to cancel (at least 10 characters)."
          className="w-full rounded-xl border border-midnight/15 bg-white px-4 py-3 text-sm text-midnight outline-none transition focus:border-peach-deep focus:ring-2 focus:ring-peach/40"
        />
        {state.fieldErrors?.reason ? <p className="text-sm font-medium text-rose-700">{state.fieldErrors.reason}</p> : null}
        <SubmitButton pendingLabel="Cancelling booking...">Confirm cancellation</SubmitButton>
      </form>
    </section>
  );
}

export function CustomerBookingDetails({ booking }: { booking: BookingDetails }) {
  const paidPaise = Math.round(Number(booking.amountPaid) * 100);
  const depositDuePaise = Math.max(0, Math.round(Number(booking.depositAmount) * 100) - paidPaise);
  const balanceDuePaise = Math.max(0, Math.round(Number(booking.totalAmount) * 100) - paidPaise);
  const depositDue = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(depositDuePaise / 100);
  const balanceDue = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(balanceDuePaise / 100);
  const canPayDeposit = (booking.status === "ACCEPTED" || booking.status === "CONFIRMED") && depositDuePaise > 0;
  const canPayBalance = (booking.status === "CONFIRMED" || booking.status === "IN_PROGRESS") && depositDuePaise === 0 && balanceDuePaise > 0;
  return (
    <div className="mt-8 space-y-6">
      <Link href="/customer" className="inline-flex items-center gap-2 text-sm font-bold text-midnight hover:text-peach-deep">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to dashboard
      </Link>

      <section className="rounded-[1.6rem] border border-midnight/10 bg-white p-6 shadow-[0_12px_36px_rgba(16,28,44,0.04)] sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Booking reference · {booking.reference}</p>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-midnight sm:text-3xl">{booking.eventName || "Creative project"}</h2>
            <p className="mt-2 text-sm text-slate-600">{booking.service.title} · {booking.servicePackage.name}</p>
          </div>
          <span className={`rounded-full px-3 py-1.5 text-xs font-extrabold ${statusTone(booking.status)}`}>{statusLabel(booking.status)}</span>
        </div>

        <div className="mt-7 grid gap-5 border-t border-midnight/10 pt-6 sm:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Professional</p>
            <p className="mt-1 font-semibold text-midnight">{booking.professionalName}</p>
            {booking.professionalSlug ? <Link href={`/providers/${booking.professionalSlug}`} className="mt-1 inline-block text-sm font-semibold text-peach-deep hover:underline">View profile</Link> : null}
            {booking.professionalPhone ? <a href={`tel:${booking.professionalPhone}`} className="mt-2 flex items-center gap-2 text-sm font-semibold text-midnight"><Phone className="h-4 w-4" aria-hidden="true" /> {booking.professionalPhone}</a> : null}
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Event schedule · IST</p>
            <p className="mt-1 font-semibold text-midnight">{dateTime(booking.startAt)}</p>
            <p className="mt-1 text-sm text-slate-500">Ends {dateTime(booking.endAt)}</p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Venue</p>
            <p className="mt-1 font-semibold text-midnight">{booking.venueName || "Not provided"}</p>
            {booking.venueAddress ? <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-600">{booking.venueAddress}</p> : null}
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-slate-500">Guest count</p>
            <p className="mt-1 font-semibold text-midnight">{booking.guestCount ? booking.guestCount.toLocaleString("en-IN") : "Not provided"}</p>
          </div>
          {booking.eventNotes ? <div className="sm:col-span-2"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Your requirements</p><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-700">{booking.eventNotes}</p></div> : null}
        </div>

        <div className="mt-7 grid gap-3 rounded-2xl bg-ivory p-5 sm:grid-cols-3">
          <div><p className="text-xs font-semibold text-slate-500">Package total</p><p className="mt-1 font-display text-xl font-extrabold text-midnight">{money(booking.totalAmount)}</p></div>
          <div><p className="text-xs font-semibold text-slate-500">Deposit requested</p><p className="mt-1 text-lg font-bold text-midnight">{money(booking.depositAmount)}</p></div>
          <div><p className="text-xs font-semibold text-slate-500">Amount recorded as paid</p><p className="mt-1 text-lg font-bold text-midnight">{money(booking.amountPaid)}</p></div>
        </div>
        {canPayDeposit ? <div className="mt-5"><RazorpayCheckout bookingId={booking.id} amount={depositDue} kind="DEPOSIT" /></div> : canPayBalance ? <div className="mt-5"><RazorpayCheckout bookingId={booking.id} amount={balanceDue} kind="BALANCE" /></div> : <p className="mt-3 flex items-center gap-2 text-xs leading-5 text-slate-500"><ReceiptText className="h-4 w-4 shrink-0" aria-hidden="true" /> {balanceDuePaise === 0 && Number(booking.amountPaid) > 0 ? "The full booking amount is recorded as paid." : depositDuePaise === 0 && Number(booking.amountPaid) > 0 ? "Your deposit is paid. The remaining balance is payable while the booking is confirmed or in progress." : "Online deposit checkout appears after acceptance, or when a confirmed booking needs a deposit top-up after a processed refund."}</p>}
        {booking.startAt > new Date() && !["CANCELLED", "REJECTED"].includes(booking.status) ? <a href={`/api/customer/bookings/${booking.id}/calendar`} className="mt-3 inline-flex min-h-10 items-center gap-2 rounded-full border border-midnight/20 px-4 text-sm font-bold text-midnight hover:border-peach-deep hover:bg-ivory"><CalendarDays className="h-4 w-4" aria-hidden="true" /> Add event to calendar (.ics)</a> : null}
        {booking.payments.some((payment) => ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"].includes(payment.status)) ? <Link href={`/customer/bookings/${booking.id}/receipt`} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-full border border-midnight/20 px-4 text-sm font-bold text-midnight hover:border-peach-deep hover:bg-ivory"><ReceiptText className="h-4 w-4" aria-hidden="true" /> View payment receipt / Save PDF</Link> : null}
        {booking.payments.length > 0 ? <div className="mt-4 border-t border-midnight/10 pt-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Payment activity</p><ul className="mt-2 space-y-2">{booking.payments.map((payment) => <li key={payment.id} className="space-y-2 rounded-xl border border-midnight/10 p-3"><div className="flex flex-wrap justify-between gap-2 text-sm"><span className="text-slate-600">{payment.kind} · {dateOnly(payment.createdAt)}</span><span className="font-semibold text-midnight">{money(payment.amount)} · {statusLabel(payment.status)}</span></div>{payment.refunds.length > 0 ? <ul className="space-y-1 border-t border-midnight/10 pt-2">{payment.refunds.map((refund) => <li key={refund.id} className="flex flex-wrap justify-between gap-2 text-xs"><span className="text-slate-600">Refund · {dateOnly(refund.createdAt)}{refund.reason ? ` · ${refund.reason}` : ""}</span><span className="font-semibold text-midnight">{money(refund.amount)} · {statusLabel(refund.status)}</span></li>)}</ul> : null}</li>)}</ul></div> : null}
        {booking.cancellationReason ? <div className="mt-5 rounded-xl border border-rose-100 bg-rose-50 p-4"><p className="text-xs font-bold uppercase tracking-wide text-rose-700">Cancellation reason</p><p className="mt-1 text-sm leading-6 text-rose-900">{booking.cancellationReason}</p></div> : null}
      </section>

      {booking.status !== "REJECTED" ? <Link href={`/messages/${booking.id}`} className="flex min-h-14 items-center justify-center gap-2 rounded-full bg-midnight px-6 text-sm font-bold text-white transition hover:bg-midnight/90">Open private booking chat</Link> : null}

      <section className="rounded-[1.6rem] border border-midnight/10 bg-white p-6 sm:p-7">
        <div className="flex items-center gap-2"><Clock3 className="h-5 w-5 text-peach-deep" aria-hidden="true" /><h2 className="font-display text-xl font-extrabold text-midnight">Booking timeline</h2></div>
        <ol className="mt-6 space-y-5">
          {booking.history.map((entry) => (
            <li key={entry.id} className="relative flex gap-4">
              <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-full bg-ivory text-peach-deep"><CheckCircle2 className="h-4 w-4" aria-hidden="true" /></span>
              <div className="min-w-0 flex-1 border-b border-midnight/10 pb-5 last:border-0 last:pb-0">
                <p className="font-semibold text-midnight">{statusLabel(entry.toStatus)}</p>
                <p className="mt-1 text-xs text-slate-500">{dateOnly(entry.createdAt)}</p>
                {entry.note ? <p className="mt-2 text-sm leading-6 text-slate-600">{entry.note}</p> : null}
              </div>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex items-center gap-2 text-xs text-slate-500"><CalendarDays className="h-4 w-4" aria-hidden="true" /> Request created {dateOnly(booking.createdAt)}</div>
      </section>

      <DisputeConversation disputes={booking.disputes} />
      {booking.canOpenDispute && !booking.disputes.some((dispute) => dispute.status === "OPEN" || dispute.status === "UNDER_REVIEW") ? <BookingDisputeForm bookingId={booking.id} /> : null}
      {booking.canReview ? <BookingReviewForm bookingId={booking.id} /> : null}
      {booking.review ? <section className="rounded-2xl border border-midnight/10 bg-white p-6"><h2 className="font-display text-lg font-extrabold text-midnight">Your review</h2><p className="mt-2 text-sm font-semibold text-peach-deep">{"★".repeat(booking.review.rating)}{"☆".repeat(5 - booking.review.rating)} · {booking.review.status.replaceAll("_", " ")}</p>{booking.review.title ? <h3 className="mt-3 font-semibold text-midnight">{booking.review.title}</h3> : null}<p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{booking.review.body}</p><p className="mt-3 text-xs text-slate-500">Submitted {dateOnly(booking.review.createdAt)}. Your review is subject to moderation.</p></section> : null}
      {paidPaise > 0 || booking.payments.some((payment) => ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"].includes(payment.status)) ? (
        <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5">
          <h2 className="font-display text-lg font-extrabold text-midnight">Need to cancel a paid booking?</h2>
          <p className="mt-2 text-sm leading-6 text-slate-700">Send Climento support a cancellation and refund-review request for this booking. Your booking will not be cancelled and no refund will be sent automatically; the team must review the booking and any applicable policy first. Refunds are confirmed only after the payment gateway reports the final result.</p>
          <Link href={`/support?bookingId=${booking.id}`} className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full border border-midnight/20 bg-white px-5 text-sm font-bold text-midnight transition hover:border-peach-deep hover:bg-ivory">Request cancellation &amp; refund review</Link>
        </section>
      ) : (
        <Link href={`/support?bookingId=${booking.id}`} className="inline-flex min-h-11 items-center justify-center rounded-full border border-midnight/15 px-5 text-sm font-bold text-midnight transition hover:border-peach-deep hover:bg-ivory">Need help with this booking? Contact support</Link>
      )}
      {booking.latestRescheduleRequest?.status === "PENDING" ? <section className="rounded-2xl border border-sky-200 bg-sky-50 p-5"><h2 className="font-bold text-midnight">Reschedule request awaiting response</h2><p className="mt-2 text-sm text-slate-700">Requested time: {dateTime(booking.latestRescheduleRequest.proposedStartAt)} – {dateTime(booking.latestRescheduleRequest.proposedEndAt)}</p><p className="mt-1 text-xs text-slate-600">Your original booking time remains reserved until the professional responds.</p></section> : null}
      {booking.canReschedule ? <RescheduleForm booking={booking} /> : null}
      {booking.canCancel ? <CancellationForm booking={booking} /> : null}
    </div>
  );
}
