import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, Clock3, Heart, MapPin, Sparkles } from "lucide-react";
import { formatINR, parseRupees } from "@/lib/money";
import type { CustomerDashboardData, CustomerBookingSummary } from "@/features/customer/queries";

function bookingStatus(status: CustomerBookingSummary["status"]) {
  switch (status) {
    case "COMPLETED":
      return { label: "Completed", className: "bg-emerald-50 text-emerald-700" };
    case "CANCELLED":
    case "REJECTED":
      return { label: status === "CANCELLED" ? "Cancelled" : "Not accepted", className: "bg-rose-50 text-rose-700" };
    case "DISPUTED":
    case "REFUND_PENDING":
    case "REFUNDED":
      return { label: status.replaceAll("_", " ").toLowerCase(), className: "bg-amber-50 text-amber-800" };
    case "IN_PROGRESS":
      return { label: "In progress", className: "bg-sky-50 text-sky-700" };
    case "CONFIRMED":
      return { label: "Confirmed", className: "bg-emerald-50 text-emerald-700" };
    case "ACCEPTED":
      return { label: "Accepted", className: "bg-sky-50 text-sky-700" };
    default:
      return { label: "Awaiting response", className: "bg-amber-50 text-amber-800" };
  }
}

function dateLabel(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function BookingRow({ booking }: { booking: CustomerBookingSummary }) {
  const status = bookingStatus(booking.status);

  return (
    <li className="flex flex-col gap-3 py-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold text-midnight">{booking.serviceName}</p>
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold capitalize ${status.className}`}>{status.label}</span>
        </div>
        <p className="mt-1 text-sm text-slate-600">{booking.professionalName} · {booking.packageName}</p>
        <p className="mt-2 flex items-center gap-2 text-xs text-slate-500">
          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
          {dateLabel(booking.startAt)}
          <span aria-hidden="true">·</span>
          Ref. {booking.reference}
        </p>
        <Link href={`/customer/bookings/${booking.id}`} className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-peach-deep hover:underline">
          View booking details <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
      <p className="shrink-0 font-display text-lg font-extrabold text-midnight">{formatINR(parseRupees(booking.totalAmount))}</p>
    </li>
  );
}

function StatCard({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: number;
  detail: string;
  icon: typeof CalendarDays;
}) {
  return (
    <article className="rounded-2xl border border-midnight/10 bg-white p-5 shadow-[0_8px_28px_rgba(16,28,44,0.035)]">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-600">{label}</p>
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-ivory text-midnight">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-4 font-display text-3xl font-extrabold tracking-tight text-midnight">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{detail}</p>
    </article>
  );
}

export function CustomerDashboardContent({ data }: { data: CustomerDashboardData }) {
  return (
    <div className="mt-10 space-y-8">
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Account overview">
        <StatCard label="All bookings" value={data.totalBookings} detail="Bookings made from your account" icon={CalendarDays} />
        <StatCard label="Upcoming" value={data.upcomingCount} detail="Requests and confirmed events" icon={Clock3} />
        <StatCard label="Completed" value={data.completedCount} detail="Successfully completed bookings" icon={CheckCircle2} />
        <StatCard label="Saved professionals" value={data.savedProfessionals} detail="Professionals saved to your account" icon={Heart} />
      </section>

      <div className="flex flex-wrap items-center justify-end">
        <Link href="/customer/saved" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-midnight/15 bg-white px-4 text-sm font-semibold text-midnight transition-colors hover:border-peach-deep hover:bg-ivory">
          <Heart className="h-4 w-4 text-peach-deep" aria-hidden="true" /> View saved professionals <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <section className="grid gap-6 xl:grid-cols-[1.35fr_0.65fr]">
        <div className="rounded-[1.6rem] border border-midnight/10 bg-white p-6 shadow-[0_12px_36px_rgba(16,28,44,0.04)] sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Your schedule</p>
              <h2 className="mt-2 font-display text-xl font-extrabold text-midnight sm:text-2xl">Upcoming bookings</h2>
              <p className="mt-1 text-sm text-slate-500">Keep track of your next creative projects.</p>
            </div>
            <CalendarDays className="h-6 w-6 text-peach-deep" aria-hidden="true" />
          </div>

          {data.upcomingBookings.length ? (
            <ul className="mt-4 divide-y divide-midnight/10">
              {data.upcomingBookings.map((booking) => <BookingRow key={booking.id} booking={booking} />)}
            </ul>
          ) : (
            <div className="mt-6 rounded-2xl bg-ivory px-5 py-8 text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-white text-peach-deep shadow-sm">
                <CalendarDays className="h-6 w-6" aria-hidden="true" />
              </span>
              <h3 className="mt-4 font-display text-lg font-bold text-midnight">No upcoming bookings yet</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">
                When you book a photographer, filmmaker or another creative professional, your upcoming event will appear here.
              </p>
              <Link href="/explore" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-midnight px-5 text-sm font-bold text-white transition-colors hover:bg-midnight-raised">
                Explore creative services <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          )}
        </div>

        <aside className="flex flex-col gap-5">
          <div className="rounded-[1.6rem] bg-midnight p-6 text-white shadow-[0_12px_36px_rgba(16,28,44,0.10)] sm:p-7">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/10 text-peach">
              <Sparkles className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-5 font-display text-xl font-extrabold">Make your next moment memorable.</h2>
            <p className="mt-2 text-sm leading-6 text-white/70">
              Explore creative talent for weddings, events, portraits, films and more.
            </p>
            <Link href="/explore" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-peach px-5 text-sm font-extrabold text-midnight transition-colors hover:bg-white">
              Discover professionals <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="rounded-[1.6rem] border border-midnight/10 bg-white p-6">
            <div className="flex items-center gap-2 text-peach-deep">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              <p className="text-xs font-extrabold uppercase tracking-[0.15em]">Across India</p>
            </div>
            <h3 className="mt-3 font-display text-lg font-extrabold text-midnight">Find talent closer to your event.</h3>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Browse creative services and send booking requests directly from a verified professional&apos;s profile.
            </p>
            <Link href="/explore" className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-midnight hover:text-peach-deep">
              Browse services <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </aside>
      </section>

      <section className="rounded-[1.6rem] border border-midnight/10 bg-white p-6 shadow-[0_12px_36px_rgba(16,28,44,0.04)] sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Account activity</p>
            <h2 className="mt-2 font-display text-xl font-extrabold text-midnight">Recent bookings</h2>
          </div>
          <span className="text-xs font-medium text-slate-500">Latest 4</span>
        </div>
        {data.recentBookings.length ? (
          <ul className="mt-3 divide-y divide-midnight/10">
            {data.recentBookings.map((booking) => <BookingRow key={booking.id} booking={booking} />)}
          </ul>
        ) : (
          <p className="mt-4 rounded-xl bg-ivory p-5 text-sm leading-6 text-slate-600">
            Your booking activity will appear here after you make your first booking.
          </p>
        )}
      </section>
    </div>
  );
}
