import type { BookingTrendPoint } from "@/features/analytics/booking-trends";

export function BookingTrend({ points }: { points: BookingTrendPoint[] }) {
  const peak = Math.max(1, ...points.map((point) => point.bookings));
  return (
    <section className="rounded-[1.6rem] border border-midnight/10 bg-white p-6 shadow-[0_8px_28px_rgba(16,28,44,0.035)] sm:p-8" aria-labelledby="booking-trend-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Business analytics</p>
          <h2 id="booking-trend-heading" className="mt-2 font-display text-xl font-extrabold text-midnight">Booking activity · last 6 months</h2>
          <p className="mt-1 text-sm text-slate-600">Monthly requests received and completed bookings</p>
        </div>
        <div className="flex gap-4 text-xs font-semibold text-slate-600"><span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-midnight" />All requests</span><span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-peach-deep" />Completed</span></div>
      </div>
      <div className="mt-7 grid grid-cols-6 gap-2 sm:gap-4">
        {points.map((point) => (
          <div key={point.month} className="min-w-0 text-center">
            <div className="flex h-32 items-end justify-center gap-1 rounded-xl bg-ivory/70 px-1 pb-2 sm:gap-2">
              <div className="flex h-full w-3 max-w-[38%] flex-col justify-end rounded-t-md bg-midnight/10" title={`${point.bookings} booking requests`}>
                <div className="w-full rounded-t-md bg-midnight" style={{ height: `${(point.bookings / peak) * 100}%` }} />
              </div>
              <div className="flex h-full w-3 max-w-[38%] flex-col justify-end rounded-t-md bg-peach/20" title={`${point.completed} completed bookings`}>
                <div className="w-full rounded-t-md bg-peach-deep" style={{ height: `${(point.completed / peak) * 100}%` }} />
              </div>
            </div>
            <p className="mt-2 text-[11px] font-semibold text-slate-600 sm:text-xs">{point.month}</p>
            <p className="mt-1 text-[10px] text-slate-500">{point.bookings} / {point.completed}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-slate-500">Counts are based on booking request creation month, not event date.</p>
    </section>
  );
}
