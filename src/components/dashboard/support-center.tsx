"use client";

import Link from "next/link";
import { useActionState } from "react";
import { LifeBuoy, Plus, MessageCircle, ArrowRight } from "lucide-react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { createSupportTicketAction } from "@/features/support/actions";

type Ticket = {
  id: string; reference: string; subject: string; status: string; priority: string; createdAt: Date; updatedAt: Date;
  booking: { reference: string } | null; _count: { messages: number };
};

function statusStyle(status: string) {
  if (status === "RESOLVED" || status === "CLOSED") return "bg-emerald-50 text-emerald-700";
  if (status === "WAITING_ON_CUSTOMER") return "bg-amber-50 text-amber-800";
  return "bg-sky-50 text-sky-700";
}

export function SupportCenter({ tickets, bookingId = "" }: { tickets: Ticket[]; bookingId?: string }) {
  const [state, action] = useActionState(createSupportTicketAction, initialFormState);
  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)]">
      <section className="rounded-3xl border border-midnight/10 bg-white p-6 shadow-[0_12px_36px_rgba(16,28,44,0.04)] sm:p-8">
        <div className="flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-2xl bg-ivory text-peach-deep"><LifeBuoy className="h-5 w-5" /></span><div><h2 className="font-display text-xl font-extrabold text-midnight">{bookingId ? "Request paid-booking cancellation review" : "Create a support request"}</h2><p className="mt-1 text-sm text-slate-500">{bookingId ? "Climento will review the booking and payment before any cancellation or refund is processed." : "Tell our team what you need help with."}</p></div></div>
        {state.error ? <div className="mt-5"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
        <form action={action} className="mt-6 space-y-4">
          <div><label htmlFor="support-subject" className="block text-sm font-semibold text-midnight">Subject</label><input id="support-subject" name="subject" required minLength={5} maxLength={120} defaultValue={bookingId ? "Please review cancellation and refund for my paid booking" : ""} placeholder="e.g. Need help with my booking" className="mt-1.5 h-12 w-full rounded-xl border border-midnight/15 px-4 text-sm outline-none focus:border-peach-deep focus:ring-2 focus:ring-peach/40" />{state.fieldErrors?.subject ? <p className="mt-1 text-sm text-rose-700">{state.fieldErrors.subject}</p> : null}</div>
          <div><label htmlFor="support-message" className="block text-sm font-semibold text-midnight">How can we help?</label><textarea id="support-message" name="message" required minLength={10} maxLength={4000} rows={5} defaultValue={bookingId ? "I want to request cancellation of this booking. Please review the booking status, payment records and applicable cancellation policy, and tell me the eligible refund amount and next steps. I understand that this request does not cancel the booking or issue an automatic refund." : ""} placeholder="Explain the issue and include any useful details." className="mt-1.5 w-full rounded-xl border border-midnight/15 px-4 py-3 text-sm outline-none focus:border-peach-deep focus:ring-2 focus:ring-peach/40" />{state.fieldErrors?.message ? <p className="mt-1 text-sm text-rose-700">{state.fieldErrors.message}</p> : null}</div>
          <input type="hidden" name="bookingId" value={bookingId} />
          {bookingId ? <input type="hidden" name="requestType" value="PAID_CANCELLATION" /> : null}
          <SubmitButton pendingLabel="Creating request..."><span className="inline-flex items-center gap-2"><Plus className="h-4 w-4" /> {bookingId ? "Submit cancellation review" : "Create support request"}</span></SubmitButton>
        </form>
      </section>
      <section className="rounded-3xl border border-midnight/10 bg-white p-6 sm:p-8">
        <div className="flex items-center gap-3"><MessageCircle className="h-5 w-5 text-peach-deep" /><h2 className="font-display text-xl font-extrabold text-midnight">Your requests</h2></div>
        {tickets.length ? <div className="mt-5 space-y-3">{tickets.map((ticket) => <Link key={ticket.id} href={`/support/${ticket.id}`} className="block rounded-2xl border border-midnight/10 p-4 transition hover:border-peach-deep/50 hover:bg-ivory/50"><div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-extrabold tracking-wide text-peach-deep">{ticket.reference}</span><span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${statusStyle(ticket.status)}`}>{ticket.status.replaceAll("_", " ")}</span></div><p className="mt-2 font-semibold text-midnight">{ticket.subject}</p><p className="mt-1 text-xs text-slate-500">{ticket._count.messages} messages{ticket.booking ? ` · Booking ${ticket.booking.reference}` : ""}</p><span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-midnight">Open request <ArrowRight className="h-3 w-3" /></span></Link>)}</div> : <p className="mt-5 rounded-2xl bg-ivory p-5 text-sm leading-6 text-slate-600">You have not created a support request yet. Use the form to contact the Climento support team.</p>}
      </section>
    </div>
  );
}
