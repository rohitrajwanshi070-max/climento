"use client";

import Link from "next/link";
import { LifeBuoy, MessageSquareText } from "lucide-react";

type Ticket = {
  id: string; reference: string; subject: string; status: string; priority: string; createdAt: Date; updatedAt: Date;
  requester: { name: string; email: string }; booking: { reference: string } | null; _count: { messages: number };
};

export function AdminSupportInbox({ tickets }: { tickets: Ticket[] }) {
  return <div className="mt-8 rounded-3xl border border-midnight/10 bg-white p-6 shadow-[0_12px_36px_rgba(16,28,44,0.04)] sm:p-8"><div className="flex items-center gap-3"><LifeBuoy className="h-6 w-6 text-peach-deep" /><div><h2 className="font-display text-xl font-extrabold text-midnight">Support inbox</h2><p className="mt-1 text-sm text-slate-500">{tickets.length} recent requests</p></div></div>{tickets.length ? <div className="mt-6 divide-y divide-midnight/10">{tickets.map((ticket) => <Link key={ticket.id} href={`/support/${ticket.id}`} className="flex flex-wrap items-center justify-between gap-4 py-5 first:pt-0 last:pb-0 hover:bg-ivory/40"><div className="min-w-0"><p className="text-xs font-extrabold tracking-wide text-peach-deep">{ticket.reference} · {ticket.requester.name}</p><p className="mt-1 font-semibold text-midnight">{ticket.subject}</p><p className="mt-1 text-xs text-slate-500">{ticket.requester.email}{ticket.booking ? ` · Booking ${ticket.booking.reference}` : ""}</p></div><div className="flex items-center gap-3"><div className="flex flex-wrap items-center gap-2"><span className={`rounded-full px-3 py-1.5 text-xs font-bold ${ticket.priority === "URGENT" ? "bg-rose-100 text-rose-800" : ticket.priority === "HIGH" ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"}`}>{ticket.priority}</span><span className="rounded-full bg-sky-50 px-3 py-1.5 text-xs font-bold text-sky-700">{ticket.status.replaceAll("_", " ")}</span></div><span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500"><MessageSquareText className="h-4 w-4" />{ticket._count.messages}</span></div></Link>)}</div> : <p className="mt-6 rounded-2xl bg-ivory p-5 text-sm text-slate-600">No support requests have been created yet.</p>}</div>;
}
