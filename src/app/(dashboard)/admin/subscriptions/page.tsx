import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const money = (value: { toString(): string }) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value.toString()));

const date = (value: Date) =>
  new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" }).format(value);

const statusStyle: Record<string, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-700",
  TRIALING: "bg-sky-50 text-sky-700",
  PAST_DUE: "bg-amber-50 text-amber-800",
  CANCELLED: "bg-slate-100 text-slate-600",
  EXPIRED: "bg-slate-100 text-slate-600",
  PAUSED: "bg-orange-50 text-orange-700",
};

export default async function AdminSubscriptionsPage() {
  await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const [subscriptions, counts] = await Promise.all([
    prisma.subscription.findMany({
      orderBy: [{ currentPeriodEnd: "asc" }, { createdAt: "desc" }],
      take: 200,
      select: {
        id: true, status: true, currentPeriodStart: true, currentPeriodEnd: true,
        cancelAtPeriodEnd: true, createdAt: true, gatewaySubscriptionId: true,
        plan: { select: { name: true, code: true, priceMonthly: true, priceYearly: true } },
        provider: { select: { displayName: true, user: { select: { email: true } } } },
        agency: { select: { name: true, owner: { select: { email: true } } } },
      },
    }),
    prisma.subscription.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);

  const countByStatus = new Map(counts.map((item) => [item.status, item._count._all]));
  const activeCount = (countByStatus.get("ACTIVE") ?? 0) + (countByStatus.get("TRIALING") ?? 0);
  const pastDueCount = countByStatus.get("PAST_DUE") ?? 0;
  const endingCount = subscriptions.filter((item) => item.cancelAtPeriodEnd).length;

  return (
    <DashboardHome
      roleLabel="Administrator"
      heading="Subscription operations"
      description="Monitor plan assignments, billing periods, scheduled cancellations and gateway references. This workspace does not charge or renew partners."
      nextStepTitle="Billing safety"
      nextStepDescription="A subscription is not considered renewed until a verified payment-provider event confirms it. Expired records are never extended by this dashboard."
    >
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <section className="rounded-2xl border border-midnight/10 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Active + trialling</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-midnight">{activeCount}</p>
        </section>
        <section className="rounded-2xl border border-midnight/10 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Past due</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-midnight">{pastDueCount}</p>
        </section>
        <section className="rounded-2xl border border-midnight/10 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Scheduled to end</p>
          <p className="mt-2 font-display text-3xl font-extrabold text-midnight">{endingCount}</p>
        </section>
      </div>

      <section className="mt-8 rounded-2xl border border-midnight/10 bg-white p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-extrabold text-midnight">Subscription records</h2>
            <p className="mt-1 text-sm text-slate-500">Showing the latest 200 records, ordered by period end.</p>
          </div>
          <a href="/admin/plans" className="rounded-full border border-midnight/20 px-4 py-2 text-xs font-bold text-midnight hover:bg-ivory">Manage plan catalogue</a>
        </div>
        <div className="mt-5 space-y-3">
          {subscriptions.map((item) => {
            const partnerName = item.provider?.displayName ?? item.agency?.name ?? "Partner unavailable";
            const partnerEmail = item.provider?.user.email ?? item.agency?.owner.email ?? "—";
            return (
              <article key={item.id} className="rounded-xl border border-midnight/10 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-bold text-midnight">{partnerName}</p>
                    <p className="mt-1 break-all text-xs text-slate-500">{partnerEmail}</p>
                    <p className="mt-2 text-sm font-semibold text-midnight">{item.plan.name} <span className="font-normal text-slate-500">({item.plan.code})</span></p>
                    <p className="mt-1 text-xs text-slate-500">{money(item.plan.priceMonthly)} / month{item.plan.priceYearly ? ` · ${money(item.plan.priceYearly)} / year` : ""}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase ${statusStyle[item.status] ?? "bg-slate-100 text-slate-600"}`}>{item.status.replaceAll("_", " ")}</span>
                    {item.cancelAtPeriodEnd ? <span className="rounded-full bg-amber-50 px-3 py-1 text-[10px] font-bold text-amber-800">Ends this period</span> : null}
                  </div>
                </div>
                <div className="mt-4 grid gap-2 border-t border-midnight/10 pt-3 text-xs text-slate-600 sm:grid-cols-3">
                  <p>Period start: <strong className="text-midnight">{date(item.currentPeriodStart)}</strong></p>
                  <p>Period end: <strong className="text-midnight">{date(item.currentPeriodEnd)}</strong></p>
                  <p>Created: <strong className="text-midnight">{date(item.createdAt)}</strong></p>
                </div>
                <p className="mt-2 break-all text-[11px] text-slate-400">Record: {item.id} · Gateway: {item.gatewaySubscriptionId ?? "Not linked"}</p>
              </article>
            );
          })}
          {!subscriptions.length ? <div className="rounded-xl border border-dashed border-midnight/20 px-5 py-12 text-center"><p className="font-semibold text-midnight">No subscription records yet</p><p className="mt-2 text-sm text-slate-500">The plan catalogue can be prepared before paid subscriptions are activated.</p></div> : null}
        </div>
      </section>
    </DashboardHome>
  );
}
