import Link from "next/link";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { getAdminBookings, isBookingStatus } from "@/features/admin/booking-queries";
import { requireRole } from "@/lib/auth/guards";

type SearchParams = Promise<{ q?: string; status?: string; page?: string }>;
const statuses = ["PENDING", "ACCEPTED", "REJECTED", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED", "DISPUTED", "REFUND_PENDING", "REFUNDED"];

function inr(value: { toString(): string }, currency: string) {
  return new Intl.NumberFormat("en-IN", { style: "currency", currency, maximumFractionDigits: 2 }).format(Number(value.toString()));
}

export default async function AdminBookingsPage({ searchParams }: { searchParams: SearchParams }) {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 100);
  const status = params.status && isBookingStatus(params.status) ? params.status : undefined;
  const requestedPage = Number.parseInt(params.page ?? "1", 10) || 1;
  const result = await getAdminBookings({ search: query, status, page: requestedPage });
  const { bookings, total, page, pageCount } = result;

  return (
    <DashboardHome roleLabel={user.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"} heading="Booking operations" description="Search bookings across customers, individual professionals and agencies. Review status history, payment/refund state, reschedule requests and linked support cases." nextStepTitle="Operational controls" nextStepDescription="This workspace is read-only for booking state. Paid cancellations, refunds and disputed bookings must go through the audited finance/support workflows.">
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/admin" className="inline-flex min-h-10 items-center rounded-full border border-midnight/15 px-4 text-sm font-bold text-midnight hover:bg-ivory">Back to administration</Link>
        <Link href="/admin/support" className="inline-flex min-h-10 items-center rounded-full border border-midnight/15 px-4 text-sm font-bold text-midnight hover:bg-ivory">Support inbox</Link>
        <Link href="/admin/disputes" className="inline-flex min-h-10 items-center rounded-full border border-midnight/15 px-4 text-sm font-bold text-midnight hover:bg-ivory">Disputes</Link>
      </div>
      <form method="get" className="mt-6 grid gap-3 rounded-2xl border border-midnight/10 bg-white p-4 sm:grid-cols-[1fr_220px_auto_auto]">
        <label className="sr-only" htmlFor="booking-search">Search bookings</label>
        <input id="booking-search" name="q" defaultValue={query} placeholder="Booking reference, event or venue…" className="min-h-11 min-w-0 rounded-xl border border-midnight/15 px-4 text-sm text-midnight" />
        <label className="sr-only" htmlFor="booking-status">Booking status</label>
        <select id="booking-status" name="status" defaultValue={status ?? ""} className="min-h-11 rounded-xl border border-midnight/15 px-3 text-sm text-midnight">
          <option value="">All booking statuses</option>
          {statuses.map((item) => <option key={item} value={item}>{item.replaceAll("_", " ")}</option>)}
        </select>
        <button type="submit" className="min-h-11 rounded-full bg-midnight px-5 text-sm font-bold text-white">Filter</button>
        <Link href="/admin/bookings" className="inline-flex min-h-11 items-center justify-center rounded-full border border-midnight/15 px-5 text-sm font-bold text-midnight">Clear</Link>
      </form>
      <p className="mt-4 text-sm text-slate-500">Showing {bookings.length ? (page - 1) * result.pageSize + 1 : 0}–{(page - 1) * result.pageSize + bookings.length} of {total.toLocaleString("en-IN")} matching bookings.</p>
      <div className="mt-5 space-y-4">
        {bookings.length ? bookings.map((booking) => {
          const partner = booking.provider?.displayName ?? booking.agency?.name ?? "Partner unavailable";
          const paymentTotal = booking.payments.reduce((sum, item) => sum + Number(item.amount.toString()), 0);
          const refundTotal = booking.refunds.reduce((sum, item) => sum + Number(item.amount.toString()), 0);
          return (
            <article key={booking.id} className="rounded-2xl border border-midnight/10 bg-white p-5 shadow-[0_8px_28px_rgba(16,28,44,0.035)]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-xs font-extrabold uppercase tracking-wide text-peach-deep">{booking.reference}</p><h2 className="mt-1 font-display text-lg font-extrabold text-midnight">{booking.eventName || booking.venueName || "Creative service booking"}</h2><p className="mt-1 text-sm text-slate-600">Customer: {booking.customer.user.name} · {booking.customer.user.email}</p><p className="mt-1 text-sm text-slate-600">Professional / agency: {partner}</p></div>
                <span className="rounded-full bg-ivory px-3 py-1.5 text-xs font-bold text-midnight">{booking.status.replaceAll("_", " ")}</span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 text-xs text-slate-500 sm:grid-cols-4">
                <p>Event date<strong className="block pt-1 text-slate-700">{booking.startAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}</strong></p>
                <p>Booking total<strong className="block pt-1 text-slate-700">{inr(booking.totalAmount, booking.currency)}</strong></p>
                <p>Amount paid on record<strong className="block pt-1 text-slate-700">{inr(booking.amountPaid, booking.currency)}</strong></p>
                <p>Reschedule count<strong className="block pt-1 text-slate-700">{booking.rescheduleCount}</strong></p>
              </div>
              <div className="mt-4 flex flex-wrap gap-2 text-xs">
                <span className="rounded-lg bg-slate-100 px-3 py-2 text-slate-700">Payment rows: {booking.payments.length} · {booking.payments.map((p) => p.status).join(", ") || "None"}</span>
                <span className="rounded-lg bg-slate-100 px-3 py-2 text-slate-700">Refund rows: {booking.refunds.length} · {booking.refunds.map((p) => p.status).join(", ") || "None"}</span>
                <span className="rounded-lg bg-slate-100 px-3 py-2 text-slate-700">Latest 3 payment amounts ₹{paymentTotal.toFixed(2)} · refund amounts ₹{refundTotal.toFixed(2)}</span>
                <span className="rounded-lg bg-slate-100 px-3 py-2 text-slate-700">Disputes: {booking._count.disputes} · Support tickets: {booking._count.tickets}</span>
              </div>
              {booking.rescheduleRequests.length ? <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4"><p className="text-xs font-extrabold uppercase tracking-wide text-amber-800">Pending reschedule request</p>{booking.rescheduleRequests.map((request) => <p key={request.id} className="mt-2 text-sm text-amber-900">Proposed: {request.proposedStartAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} – {request.proposedEndAt.toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })}{request.message ? " · " + request.message : ""}</p>)}</div> : null}
              {booking.cancellationReason ? <p className="mt-4 rounded-xl bg-rose-50 p-3 text-sm text-rose-800">Cancellation reason: {booking.cancellationReason}</p> : null}
              <details className="mt-4 border-t border-midnight/10 pt-4"><summary className="cursor-pointer text-sm font-bold text-midnight">Recent booking history</summary><ul className="mt-3 space-y-2">{booking.history.map((event) => <li key={event.createdAt.toISOString()} className="text-xs text-slate-600">{event.createdAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} · {event.fromStatus ?? "CREATED"} → {event.toStatus}{event.note ? " · " + event.note : ""}</li>)}</ul></details>
            </article>
          );
        }) : <div className="rounded-2xl border border-midnight/10 bg-white p-8 text-sm text-slate-600">No bookings match these filters.</div>}
      </div>
      {pageCount > 1 ? (
        <nav aria-label="Booking operations pages" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-midnight/10 bg-white p-4">
          <p className="text-sm text-slate-600">Page {page} of {pageCount}</p>
          <div className="flex gap-2">
            {page > 1 ? <Link href={{ pathname: "/admin/bookings", query: { ...(query ? { q: query } : {}), ...(status ? { status } : {}), page: String(page - 1) } }} className="inline-flex min-h-10 items-center rounded-full border border-midnight/15 px-4 text-sm font-bold text-midnight hover:bg-ivory">Previous</Link> : null}
            {page < pageCount ? <Link href={{ pathname: "/admin/bookings", query: { ...(query ? { q: query } : {}), ...(status ? { status } : {}), page: String(page + 1) } }} className="inline-flex min-h-10 items-center rounded-full bg-midnight px-4 text-sm font-bold text-white hover:bg-midnight-raised">Next</Link> : null}
          </div>
        </nav>
      ) : null}
    </DashboardHome>
  );
}
