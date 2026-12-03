import Link from "next/link";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { toggleSubscriptionPlanAction } from "@/features/admin/subscription-plan-actions";
import { PlanCreateForm } from "@/components/dashboard/admin-subscription-plan-form";

export const dynamic = "force-dynamic";

export default async function AdminPlansPage() {
  await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const plans = await prisma.subscriptionPlan.findMany({
    orderBy: [{ isActive: "desc" }, { priceMonthly: "asc" }],
    take: 100,
    select: {
      id: true, code: true, name: true, description: true, priceMonthly: true, priceYearly: true,
      commissionRateOverride: true, features: true, isActive: true, _count: { select: { subscriptions: true } },
    },
  });
  return (
    <DashboardHome roleLabel="Administrator" heading="Subscription plan catalogue" description="Create and maintain future professional and agency plan definitions. Plan changes are audit logged." nextStepTitle="Billing activation is separate" nextStepDescription="This page defines plan catalogue data only. It does not charge providers, start subscriptions or change commission on existing bookings.">
      <div className="mt-8 space-y-8">
        <PlanCreateForm />
        <section className="rounded-2xl border border-midnight/10 bg-white p-5 sm:p-7">
          <h2 className="font-display text-xl font-extrabold text-midnight">Existing plans ({plans.length})</h2>
          <div className="mt-5 divide-y divide-midnight/10">
            {plans.map((plan) => (
              <article key={plan.id} className="flex flex-col gap-4 py-5 first:pt-0 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2"><h3 className="font-bold text-midnight">{plan.name}</h3><span className="rounded-full bg-ivory px-2.5 py-1 text-[10px] font-bold uppercase text-slate-600">{plan.code}</span><span className={plan.isActive ? "rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-700" : "rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold text-slate-600"}>{plan.isActive ? "Active" : "Paused"}</span></div>
                  {plan.description ? <p className="mt-1 text-sm text-slate-600">{plan.description}</p> : null}
                  <p className="mt-2 text-sm text-midnight">₹{plan.priceMonthly.toString()} / month{plan.priceYearly ? ` · ₹${plan.priceYearly.toString()} / year` : ""}</p>
                  {plan.commissionRateOverride ? <p className="mt-1 text-xs text-slate-500">Commission override: {plan.commissionRateOverride.toString()}%</p> : null}
                  <p className="mt-1 text-xs text-slate-500">{plan._count.subscriptions} linked subscription records</p>
                  {Array.isArray(plan.features) ? <ul className="mt-2 list-disc pl-5 text-xs text-slate-600">{plan.features.map((feature, index) => typeof feature === "string" ? <li key={index}>{feature}</li> : null)}</ul> : null}
                </div>
                <form action={toggleSubscriptionPlanAction}>
                  <input type="hidden" name="planId" value={plan.id} />
                  <button className="rounded-full border border-midnight/20 px-4 py-2 text-xs font-bold text-midnight hover:bg-ivory">{plan.isActive ? "Pause plan" : "Activate plan"}</button>
                </form>
              </article>
            ))}
            {!plans.length ? <p className="py-8 text-sm text-slate-500">No subscription plans have been created.</p> : null}
          </div>
        </section>
      </div>
    </DashboardHome>
  );
}
