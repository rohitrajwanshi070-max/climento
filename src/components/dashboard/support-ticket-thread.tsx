"use client";

import Link from "next/link";
import { useActionState } from "react";
import { ArrowLeft, MessageCircle, Send } from "lucide-react";
import { FormAlert, SubmitButton } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { displaySupportTicketSubject, isPaidCancellationTicket } from "@/lib/support-ticket-labels";
import { replyToSupportTicketAction, updateSupportTicketPriorityAction, updateSupportTicketStatusAction } from "@/features/support/actions";

type TicketData = {
  id: string; reference: string; subject: string; status: string; priority: string; createdAt: Date; updatedAt: Date; closedAt: Date | null;
  requesterId: string; requester: { id: string; name: string; email: string }; booking: { id: string; reference: string; status: string } | null;
  messages: { id: string; body: string; isInternal: boolean; createdAt: Date; author: { id: string; name: string; role: string } }[];
  isStaff: boolean; isRequester: boolean;
};

function stamp(value: Date) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(value);
}

function ReplyForm({ ticket }: { ticket: TicketData }) {
  const [state, action] = useActionState(replyToSupportTicketAction, initialFormState);
  return <section className="rounded-3xl border border-midnight/10 bg-white p-6 sm:p-8"><h2 className="font-display text-lg font-extrabold text-midnight">Send a reply</h2>{state.error ? <div className="mt-4"><FormAlert tone="error">{state.error}</FormAlert></div> : null}{state.success ? <div className="mt-4"><FormAlert tone="success">{state.success}</FormAlert></div> : null}{ticket.status === "CLOSED" ? <p className="mt-3 text-sm text-slate-600">This request is closed. Please create a new request if you need further help.</p> : <form action={action} className="mt-4 space-y-3"><input type="hidden" name="ticketId" value={ticket.id} /><label htmlFor="support-reply" className="block text-sm font-semibold text-midnight">Message</label><textarea id="support-reply" name="message" required minLength={2} maxLength={4000} rows={4} placeholder="Write your reply..." className="w-full rounded-xl border border-midnight/15 px-4 py-3 text-sm outline-none focus:border-peach-deep focus:ring-2 focus:ring-peach/40" />{state.fieldErrors?.message ? <p className="text-sm text-rose-700">{state.fieldErrors.message}</p> : null}{ticket.isStaff ? <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" name="internalNote" value="true" className="h-4 w-4 rounded border-midnight/30" /> Add as private staff-only note (customer cannot see this)</label> : null}<SubmitButton pendingLabel="Sending reply..."><span className="inline-flex items-center gap-2"><Send className="h-4 w-4" /> Send reply</span></SubmitButton></form>}</section>;
}

function AdminPriorityForm({ ticket }: { ticket: TicketData }) {
  const [state, action] = useActionState(updateSupportTicketPriorityAction, initialFormState);
  return <section className="rounded-3xl border border-midnight/10 bg-white p-6"><h2 className="font-display text-lg font-extrabold text-midnight">Ticket priority</h2>{state.error ? <div className="mt-3"><FormAlert tone="error">{state.error}</FormAlert></div> : null}{state.success ? <div className="mt-3"><FormAlert tone="success">{state.success}</FormAlert></div> : null}<form action={action} className="mt-4 space-y-3"><input type="hidden" name="ticketId" value={ticket.id} /><select name="priority" defaultValue={ticket.priority} className="h-12 w-full rounded-xl border border-midnight/15 px-3 text-sm"><option value="LOW">Low</option><option value="NORMAL">Normal</option><option value="HIGH">High</option><option value="URGENT">Urgent</option></select><SubmitButton pendingLabel="Saving priority...">Update priority</SubmitButton></form></section>;
}

function AdminStatusForm({ ticket }: { ticket: TicketData }) {
  const [state, action] = useActionState(updateSupportTicketStatusAction, initialFormState);
  return <section className="rounded-3xl border border-midnight/10 bg-white p-6"><h2 className="font-display text-lg font-extrabold text-midnight">Manage request</h2>{state.error ? <div className="mt-3"><FormAlert tone="error">{state.error}</FormAlert></div> : null}{state.success ? <div className="mt-3"><FormAlert tone="success">{state.success}</FormAlert></div> : null}<form action={action} className="mt-4 space-y-3"><input type="hidden" name="ticketId" value={ticket.id} /><label htmlFor="ticket-status" className="block text-sm font-semibold text-midnight">Status</label><select id="ticket-status" name="status" defaultValue={ticket.status} className="h-12 w-full rounded-xl border border-midnight/15 px-3 text-sm"><option value="OPEN">Open</option><option value="IN_PROGRESS">In progress</option><option value="WAITING_ON_CUSTOMER">Waiting on customer</option><option value="RESOLVED">Resolved</option><option value="CLOSED">Closed</option></select><SubmitButton pendingLabel="Saving status...">Update status</SubmitButton></form></section>;
}

export function SupportTicketThread({ ticket }: { ticket: TicketData }) {
  const paidCancellation = isPaidCancellationTicket(ticket.subject);
  return <div className="mt-8 space-y-6"><Link href={ticket.isStaff ? "/admin/support" : "/support"} className="inline-flex items-center gap-2 text-sm font-bold text-midnight hover:text-peach-deep"><ArrowLeft className="h-4 w-4" /> Back to support requests</Link><section className="rounded-3xl border border-midnight/10 bg-white p-6 shadow-[0_12px_36px_rgba(16,28,44,0.04)] sm:p-8"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-extrabold tracking-[0.16em] text-peach-deep">{ticket.reference}</p><h2 className="mt-2 font-display text-2xl font-extrabold text-midnight">{displaySupportTicketSubject(ticket.subject)}</h2>{paidCancellation ? <span className="mt-3 inline-flex rounded-full bg-amber-100 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide text-amber-900">Paid cancellation review</span> : null}</div><span className="rounded-full bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-700">{ticket.status.replaceAll("_", " ")}</span></div><div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500"><span>Opened {stamp(ticket.createdAt)}</span>{ticket.booking ? <span>Booking {ticket.booking.reference}</span> : null}{ticket.isStaff ? <span>From {ticket.requester.name} · {ticket.requester.email}</span> : null}</div></section><section className="rounded-3xl border border-midnight/10 bg-white p-6 sm:p-8"><div className="flex items-center gap-2"><MessageCircle className="h-5 w-5 text-peach-deep" /><h2 className="font-display text-lg font-extrabold text-midnight">Conversation</h2></div><div className="mt-6 space-y-4">{ticket.messages.map((message) => { const own = ticket.isStaff ? message.author.role === "ADMIN" || message.author.role === "SUPER_ADMIN" : message.author.id === ticket.requesterId; return <article key={message.id} className={`max-w-3xl rounded-2xl p-4 ${own ? "ml-auto bg-midnight text-white" : "bg-ivory text-midnight"}`}><div className="flex flex-wrap items-center justify-between gap-3"><p className={`text-xs font-bold ${own ? "text-white/75" : "text-slate-500"}`}>{message.author.name} · {message.author.role.replaceAll("_", " ")}</p><time className={`text-[11px] ${own ? "text-white/60" : "text-slate-400"}`}>{stamp(message.createdAt)}</time></div>{message.isInternal ? <p className="mt-2 text-[11px] font-extrabold uppercase tracking-wide text-amber-700">Private staff-only note</p> : null}<p className="mt-2 whitespace-pre-wrap text-sm leading-6">{message.body}</p></article>; })}</div></section><ReplyForm ticket={ticket} />{ticket.isStaff ? <><AdminPriorityForm ticket={ticket} /><AdminStatusForm ticket={ticket} /></> : null}</div>;
}
