import type { RevenueTrendPoint } from "@/features/analytics/revenue-trends";
import { formatINR, parseRupees } from "@/lib/money";

function money(value: number) {
  return formatINR(parseRupees(value.toFixed(2)));
}

export function RevenueTrend({ points }: { points: RevenueTrendPoint[] }) {
  const peak = Math.max(1, ...points.map((point) => point.gross));
  return (
    <section className="rounded-[1.6rem] border border-midnight/10 bg-white p-6 shadow-[0_8px_28px_rgba(16,28,44,0.035)] sm:p-8" aria-labelledby="revenue-trend-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Financial analytics</p>
          <h2 id="revenue-trend-heading" className="mt-2 font-display text-xl font-extrabold text-midnight">Completed booking value · last 6 months</h2>
          <p className="mt-1 text-sm text-slate-600">Monthly gross booking value and Climento commission</p>
        </div>
        <p className="text-xs text-slate-500">INR · completed projects only</p>
      </div>
      <div className="mt-7 grid grid-cols-6 gap-2 sm:gap-4">
        {points.map((point) => (
          <div key={point.month} className="min-w-0 text-center">
            <div className="flex h-32 items-end justify-center rounded-xl bg-ivory/70 px-1 pb-2">
              <div className="flex h-full w-full max-w-12 flex-col justify-end overflow-hidden rounded-t-md bg-midnight/10">
                <div className="w-full rounded-t-md bg-peach-deep" style={{ height: `${(point.gross / peak) * 100}%` }} title={`${money(point.gross)} gross booking value`} />
              </div>
            </div>
            <p className="mt-2 text-[11px] font-semibold text-slate-600 sm:text-xs">{point.month}</p>
            <p className="mt-1 text-[10px] text-slate-500">{point.completed} jobs</p>
            <p className="mt-1 truncate text-[10px] font-semibold text-midnight">{money(point.gross)}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-xs text-slate-500">Values use the booking&apos;s saved total and commission at completion; they are not payout confirmations.</p>
    </section>
  );
}
