"use client";

import Link from "next/link";
import { useActionState } from "react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { decideProviderBookingAction, updateProviderBookingProgressAction } from "@/features/bookings/provider-actions";
import { decideRescheduleRequestAction } from "@/features/bookings/reschedule-actions";
import { DisputeConversation } from "@/components/dashboard/dispute-conversation";
import { PartnerBookingCancellationForm } from "@/components/dashboard/partner-booking-cancellation-form";

type BookingItem = {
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
  createdAt: Date;
  service: { title: string };
  servicePackage: { name: string };
  customerName: string;
  disputes: { id: string; reason: string; description: string | null; status: string; resolution: string | null; createdAt: Date; evidence: { id: string; originalName: string; format: string; sizeBytes: number; createdAt: Date; uploadedBy: { name: string } }[]; messages: { id: string; body: string; evidenceNotes: string | null; createdAt: Date; author: { name: string; role: string } }[] }[];
};

function dateTime(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
    hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata",
  }).format(date);
}

function money(value: string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value));
}

type RescheduleRequestItem = {
  id: string;
  proposedStartAt: Date;
  proposedEndAt: Date;
  previousStartAt: Date;
  previousEndAt: Date;
  message: string | null;
  createdAt: Date;
  booking: { id: string; reference: string; eventName: string | null; customer: { user: { name: string } }; service: { title: string } };
};

function RescheduleCard({ request }: { request: RescheduleRequestItem }) {
  const [state, action] = useActionState(decideRescheduleRequestAction, initialFormState);
  return (
    <article className="rounded-2xl border border-sky-200 bg-white p-5 sm:p-6">
      <p className="text-xs font-bold uppercase tracking-wide text-peach-deep">{request.booking.reference}</p>
      <h3 className="mt-2 font-display text-lg font-extrabold text-midnight">{request.booking.eventName || "Creative project"}</h3>
      <p className="mt-1 text-sm text-slate-600">{request.booking.service.title} · {request.booking.customer.user.name}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-ivory p-3"><p className="text-xs font-bold uppercase text-slate-500">Current time</p><p className="mt-1 text-sm font-semibold text-midnight">{dateTime(request.previousStartAt)} – {dateTime(request.previousEndAt)}</p></div>
        <div className="rounded-xl bg-sky-50 p-3"><p className="text-xs font-bold uppercase text-slate-500">Requested time</p><p className="mt-1 text-sm font-semibold text-midnight">{dateTime(request.proposedStartAt)} – {dateTime(request.proposedEndAt)}</p></div>
      </div>
      {request.message ? <p className="mt-3 rounded-xl bg-ivory p-3 text-sm leading-6 text-slate-700">{request.message}</p> : null}
      {state.error ? <div className="mt-3"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
      {state.success ? <div className="mt-3"><FormAlert tone="success">{state.success}</FormAlert></div> : null}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <form action={action}><input type="hidden" name="requestId" value={request.id} /><input type="hidden" name="decision" value="APPROVE" /><SubmitButton pendingLabel="Approving...">Approve new time</SubmitButton></form>
        <form action={action}><input type="hidden" name="requestId" value={request.id} /><input type="hidden" name="decision" value="REJECT" /><button type="submit" className="inline-flex min-h-12 w-full items-center justify-center rounded-full border border-rose-200 px-5 text-sm font-bold text-rose-700 transition hover:bg-rose-50">Decline request</button></form>
      </div>
    </article>
  );
}

function BookingCard({ booking }: { booking: BookingItem }) {
  const [state, action] = useActionState(decideProviderBookingAction, initialFormState);
  const [progressState, progressAction] = useActionState(updateProviderBookingProgressAction, initialFormState);
  const pending = booking.status === "PENDING";

  return (
    <article className="rounded-2xl border border-midnight/10 bg-white p-5 shadow-[0_8px_28px_rgba(16,28,44,0.035)] sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-peach-deep">{booking.reference}</p>
          <h3 className="mt-2 font-display text-xl font-extrabold text-midnight">{booking.eventName || "Creative project"}</h3>
          <p className="mt-1 text-sm text-slate-600">{booking.service.title} · {booking.servicePackage.name}</p>
        </div>
        <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${pending ? "bg-amber-50 text-amber-800" : booking.status === "ACCEPTED" ? "bg-sky-50 text-sky-700" : "bg-rose-50 text-rose-700"}`}>
          {booking.status.replaceAll("_", " ")}
        </span>
      </div>

      <div className="mt-5 grid gap-4 border-t border-midnight/10 pt-4 sm:grid-cols-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Customer</p>
          <p className="mt-1 text-sm font-semibold text-midnight">{booking.customerName}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Event schedule (IST)</p>
          <p className="mt-1 text-sm font-semibold text-midnight">{dateTime(booking.startAt)}</p>
          <p className="mt-1 text-xs text-slate-500">Ends {dateTime(booking.endAt)}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Package total</p>
          <p className="mt-1 text-sm font-semibold text-midnight">{money(booking.totalAmount)}</p>
          <p className="mt-1 text-xs text-slate-500">No payment collected yet</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Venue</p>
          <p className="mt-1 text-sm text-midnight">{booking.venueName || "Not provided"}</p>
          {booking.venueAddress ? <p className="mt-1 text-xs leading-5 text-slate-500">{booking.venueAddress}</p> : null}
        </div>
        {booking.guestCount ? <div><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Guest count</p><p className="mt-1 text-sm text-midnight">{booking.guestCount.toLocaleString("en-IN")}</p></div> : null}
      </div>

      {booking.eventNotes ? <div className="mt-4 rounded-xl bg-ivory p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Customer requirements</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-700">{booking.eventNotes}</p></div> : null}
      {booking.status !== "REJECTED" ? <Link href={`/messages/${booking.id}`} className="mt-4 inline-flex min-h-11 items-center justify-center rounded-full border border-midnight/15 px-5 text-sm font-bold text-midnight transition hover:border-peach-deep hover:bg-ivory">Message customer</Link> : null}
      <div className="mt-4"><DisputeConversation disputes={booking.disputes} /></div>

      {state.error ? <div className="mt-4"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
      {state.success ? <div className="mt-4"><FormAlert tone="success">{state.success}</FormAlert></div> : null}

      {progressState.error ? <div className="mt-4"><FormAlert tone="error">{progressState.error}</FormAlert></div> : null}
      {progressState.success ? <div className="mt-4"><FormAlert tone="success">{progressState.success}</FormAlert></div> : null}
      {booking.status === "CONFIRMED" || booking.status === "IN_PROGRESS" ? (
        <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
          <p className="text-sm font-semibold text-midnight">{booking.status === "CONFIRMED" ? "Ready to start this project?" : "Has the work been delivered?"}</p>
          <p className="mt-1 text-xs leading-5 text-slate-600">{booking.status === "CONFIRMED" ? "Start the project when you begin the booked work." : "Completion requires full payment and no active dispute or pending refund."}</p>
          <form action={progressAction} className="mt-3">
            <input type="hidden" name="bookingId" value={booking.id} />
            <input type="hidden" name="action" value={booking.status === "CONFIRMED" ? "START" : "COMPLETE"} />
            <SubmitButton pendingLabel="Updating booking...">{booking.status === "CONFIRMED" ? "Start work" : "Mark work completed"}</SubmitButton>
          </form>
        </div>
      ) : null}

      <PartnerBookingCancellationForm bookingId={booking.id} status={booking.status} />

      {pending ? (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <form action={action}>
            <input type="hidden" name="bookingId" value={booking.id} />
            <input type="hidden" name="decision" value="ACCEPT" />
            <SubmitButton pendingLabel="Accepting...">Accept booking</SubmitButton>
          </form>
          <form action={action}>
            <input type="hidden" name="bookingId" value={booking.id} />
            <input type="hidden" name="decision" value="REJECT" />
            <button type="submit" className="inline-flex min-h-12 w-full items-center justify-center rounded-full border border-rose-200 px-5 text-sm font-bold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60">
              Reject request
            </button>
          </form>
        </div>
      ) : null}
    </article>
  );
}

export function ProviderBookingInbox({ bookings, rescheduleRequests = [] }: { bookings: BookingItem[]; rescheduleRequests?: RescheduleRequestItem[] }) {
  const pending = bookings.filter((booking) => booking.status === "PENDING");
  const other = bookings.filter((booking) => booking.status !== "PENDING");

  return (
    <div className="mt-10 space-y-8">
      <section className="rounded-2xl border border-midnight/10 bg-white p-5 sm:p-6">
        <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Booking inbox</p>
        <h2 className="mt-2 font-display text-2xl font-extrabold text-midnight">{pending.length} waiting for your response</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">Review each customer&apos;s event details and decide whether you can take the booking.</p>
      </section>

      {rescheduleRequests.length ? (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-extrabold text-midnight">Reschedule requests ({rescheduleRequests.length})</h2>
          {rescheduleRequests.map((request) => <RescheduleCard key={request.id} request={request} />)}
        </section>
      ) : null}

      {pending.length ? (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-extrabold text-midnight">New requests</h2>
          {pending.map((booking) => <BookingCard key={booking.id} booking={booking} />)}
        </section>
      ) : (
        <section className="rounded-2xl border border-dashed border-midnight/20 bg-white px-6 py-10 text-center">
          <h2 className="font-display text-lg font-bold text-midnight">No new booking requests</h2>
          <p className="mt-2 text-sm text-slate-600">New customer requests will appear here when someone books one of your published packages.</p>
        </section>
      )}

      {other.length ? (
        <section className="space-y-4">
          <h2 className="font-display text-xl font-extrabold text-midnight">Previous decisions and active bookings</h2>
          {other.map((booking) => <BookingCard key={booking.id} booking={booking} />)}
        </section>
      ) : null}
    </div>
  );
}
