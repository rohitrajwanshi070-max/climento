import "server-only";
import { prisma } from "@/lib/prisma";
import { parseRupees } from "@/lib/money";
import { cancelRazorpaySubscription, createRazorpayPlan, createRazorpaySubscription, fetchRazorpaySubscription, razorpayKeyId } from "@/lib/payments/razorpay";
import { verifySubscriptionCheckoutSignatureWithSecret } from "@/lib/payments/signatures";
import { requireEnv } from "@/lib/env";

type AccountRole = "PROVIDER" | "AGENCY_OWNER";
type Interval = "monthly" | "yearly";
type Result<T> = { ok: true; data: T } | { ok: false; error: string };

function periodEnd(start: Date, interval: Interval) {
  const end = new Date(start);
  if (interval === "monthly") end.setUTCMonth(end.getUTCMonth() + 1);
  else end.setUTCFullYear(end.getUTCFullYear() + 1);
  return end;
}

export async function getSubscriptionPlansForAccount() {
  return prisma.subscriptionPlan.findMany({
    where: { isActive: true },
    orderBy: [{ priceMonthly: "asc" }, { name: "asc" }],
    select: { id: true, code: true, name: true, description: true, priceMonthly: true, priceYearly: true, features: true },
  });
}

export async function createAccountSubscriptionCheckout(userId: string, role: AccountRole, planId: string, interval: Interval): Promise<Result<{ subscriptionId: string; keyId: string; shortUrl: string | null; planName: string; amountPaise: number }>> {
  if (role !== "PROVIDER" && role !== "AGENCY_OWNER") return { ok: false, error: "Only a provider or agency owner can purchase a professional plan." };
  if (!["monthly", "yearly"].includes(interval)) return { ok: false, error: "Choose a valid billing interval." };
  try {
    const plan = await prisma.subscriptionPlan.findFirst({ where: { id: planId, isActive: true }, select: { id: true, code: true, name: true, description: true, priceMonthly: true, priceYearly: true, gatewayPlanMonthlyId: true, gatewayPlanYearlyId: true } });
    if (!plan) return { ok: false, error: "This subscription plan is no longer available." };
    const price = interval === "monthly" ? plan.priceMonthly : plan.priceYearly;
    if (!price || Number(price) <= 0) return { ok: false, error: "Annual billing is not available for this plan." };
    const amountBig = parseRupees(price.toString());
    if (amountBig < 100n || amountBig > BigInt(Number.MAX_SAFE_INTEGER)) return { ok: false, error: "The plan price is outside the supported payment range." };
    const amountPaise = Number(amountBig);

    const account = role === "PROVIDER"
      ? await prisma.provider.findUnique({ where: { userId }, select: { id: true } })
      : await prisma.agency.findFirst({ where: { ownerId: userId }, select: { id: true } });
    if (!account) return { ok: false, error: "Your professional or agency profile could not be found." };
    const accountId = account.id;
    const accountType = role === "PROVIDER" ? "provider" : "agency";

    let gatewayPlanId = interval === "monthly" ? plan.gatewayPlanMonthlyId : plan.gatewayPlanYearlyId;
    if (!gatewayPlanId) {
      const gatewayPlan = await createRazorpayPlan({ name: plan.name, description: plan.description || `Climento ${plan.name} plan`, amountPaise, period: interval });
      if (!gatewayPlan.id || gatewayPlan.item?.amount !== amountPaise || gatewayPlan.item?.currency !== "INR" || gatewayPlan.period !== interval || gatewayPlan.interval !== 1) {
        throw new Error("Razorpay returned a plan that does not match the selected Climento price.");
      }
      await prisma.subscriptionPlan.updateMany({ where: { id: plan.id, ...(interval === "monthly" ? { gatewayPlanMonthlyId: null } : { gatewayPlanYearlyId: null }) }, data: interval === "monthly" ? { gatewayPlanMonthlyId: gatewayPlan.id } : { gatewayPlanYearlyId: gatewayPlan.id } });
      const cachedPlan = await prisma.subscriptionPlan.findUnique({ where: { id: plan.id }, select: { gatewayPlanMonthlyId: true, gatewayPlanYearlyId: true } });
      gatewayPlanId = (interval === "monthly" ? cachedPlan?.gatewayPlanMonthlyId : cachedPlan?.gatewayPlanYearlyId) ?? gatewayPlan.id;
    }

    const created = await prisma.$transaction(async (tx) => {
      if (role === "PROVIDER") await tx.$queryRaw`SELECT "id" FROM "Provider" WHERE "id" = ${accountId} FOR UPDATE`;
      else await tx.$queryRaw`SELECT "id" FROM "Agency" WHERE "id" = ${accountId} FOR UPDATE`;
      const existing = await tx.subscription.findFirst({
        where: { ...(role === "PROVIDER" ? { providerId: accountId } : { agencyId: accountId }), status: { in: ["TRIALING", "ACTIVE", "PAST_DUE"] } },
        select: { id: true, currentPeriodEnd: true },
      });
      if (existing && existing.currentPeriodEnd > new Date()) throw new Error("You already have a subscription that is active or awaiting payment. Manage it before starting another plan.");
      const remote = await createRazorpaySubscription({ planId: gatewayPlanId!, accountId, accountType, planCode: plan.code });
      if (!remote.id || remote.plan_id !== gatewayPlanId) throw new Error("Razorpay did not confirm the subscription for the selected plan.");
      const now = new Date();
      const row = await tx.subscription.create({
        data: {
          planId: plan.id,
          providerId: role === "PROVIDER" ? accountId : null,
          agencyId: role === "AGENCY_OWNER" ? accountId : null,
          status: "TRIALING",
          gatewaySubscriptionId: remote.id,
          billingInterval: interval,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd(now, interval),
        },
        select: { id: true, gatewaySubscriptionId: true },
      });
      await tx.auditLog.create({ data: { actorId: userId, action: "subscription.checkout_created", entityType: "Subscription", entityId: row.id, metadata: { gatewaySubscriptionId: remote.id, planId: plan.id, interval, amountPaise, accountType } } });
      return { id: row.id, shortUrl: remote.short_url ?? null };
    }, { maxWait: 10_000, timeout: 30_000 });
    return { ok: true, data: { subscriptionId: created.id, keyId: razorpayKeyId(), shortUrl: created.shortUrl, planName: plan.name, amountPaise } };
  } catch (error) {
    console.error("[subscriptions] checkout creation failed", error);
    return { ok: false, error: error instanceof Error ? error.message : "Could not start subscription checkout." };
  }
}

export async function verifyAccountSubscriptionCheckout(userId: string, role: AccountRole, input: { subscriptionId: string; paymentId: string; signature: string }): Promise<Result<{ status: string }>> {
  if (!verifySubscriptionCheckoutSignatureWithSecret(input.subscriptionId, input.paymentId, input.signature, requireEnv("RAZORPAY_KEY_SECRET"))) {
    return { ok: false, error: "Subscription checkout signature is invalid." };
  }
  const subscription = await prisma.subscription.findFirst({
    where: {
      gatewaySubscriptionId: input.subscriptionId,
      ...(role === "PROVIDER" ? { provider: { userId } } : { agency: { ownerId: userId } }),
    },
    select: { id: true, billingInterval: true, plan: { select: { gatewayPlanMonthlyId: true, gatewayPlanYearlyId: true } }, status: true },
  });
  if (!subscription) return { ok: false, error: "Subscription was not found in your account." };
  const remote = await fetchRazorpaySubscription(input.subscriptionId);
  if (remote.id !== input.subscriptionId || remote.plan_id !== (subscription.billingInterval === "yearly" ? subscription.plan.gatewayPlanYearlyId : subscription.plan.gatewayPlanMonthlyId)) return { ok: false, error: "Razorpay subscription details do not match your Climento plan." };
  const statusMap: Record<string, "ACTIVE" | "PAST_DUE" | "CANCELLED" | "EXPIRED"> = { active: "ACTIVE", halted: "PAST_DUE", cancelled: "CANCELLED", completed: "EXPIRED" };
  const nextStatus = statusMap[remote.status];
  if (nextStatus) {
    await prisma.subscription.updateMany({
      where: { id: subscription.id, gatewaySubscriptionId: input.subscriptionId },
      data: {
        status: nextStatus,
        ...(Number.isSafeInteger(remote.current_start) && Number.isSafeInteger(remote.current_end) && (remote.current_end ?? 0) > (remote.current_start ?? 0)
          ? { currentPeriodStart: new Date(remote.current_start! * 1000), currentPeriodEnd: new Date(remote.current_end! * 1000) }
          : {}),
      },
    });
  }
  await prisma.auditLog.create({ data: { actorId: userId, action: "subscription.checkout_verified", entityType: "Subscription", entityId: subscription.id, metadata: { gatewaySubscriptionId: input.subscriptionId, gatewayPaymentId: input.paymentId, gatewayStatus: remote.status, mappedStatus: nextStatus ?? subscription.status } } });
  return { ok: true, data: { status: nextStatus ?? subscription.status } };
}

export async function getAccountSubscription(userId: string, role: AccountRole) {
  const where = role === "PROVIDER" ? { provider: { userId } } : { agency: { ownerId: userId } };
  const row = await prisma.subscription.findFirst({
    where: { ...where, status: { in: ["TRIALING", "ACTIVE", "PAST_DUE"] } },
    orderBy: { createdAt: "desc" },
    select: { id: true, status: true, billingInterval: true, currentPeriodEnd: true, cancelAtPeriodEnd: true, plan: { select: { name: true } } },
  });
  return row ? { ...row, currentPeriodEnd: row.currentPeriodEnd.toISOString() } : null;
}

export async function cancelAccountSubscription(userId: string, role: AccountRole, subscriptionId: string): Promise<Result<{ cancelAtPeriodEnd: boolean }>> {
  if (role !== "PROVIDER" && role !== "AGENCY_OWNER") return { ok: false, error: "Only the subscription owner can cancel this plan." };
  const subscription = await prisma.subscription.findFirst({
    where: { id: subscriptionId, ...(role === "PROVIDER" ? { provider: { userId } } : { agency: { ownerId: userId } }), status: { in: ["TRIALING", "ACTIVE", "PAST_DUE"] } },
    select: { id: true, gatewaySubscriptionId: true, cancelAtPeriodEnd: true, currentPeriodEnd: true },
  });
  if (!subscription?.gatewaySubscriptionId) return { ok: false, error: "Active subscription not found in your account." };
  if (subscription.cancelAtPeriodEnd) return { ok: true, data: { cancelAtPeriodEnd: true } };
  if (subscription.currentPeriodEnd <= new Date()) return { ok: false, error: "This subscription period has ended. Refresh your dashboard." };
  try {
    const remote = await cancelRazorpaySubscription(subscription.gatewaySubscriptionId);
    if (remote.id !== subscription.gatewaySubscriptionId || (remote.status !== "active" && remote.status !== "cancelled")) throw new Error("Razorpay did not confirm end-of-cycle cancellation.");
    await prisma.subscription.updateMany({ where: { id: subscription.id, gatewaySubscriptionId: subscription.gatewaySubscriptionId }, data: { cancelAtPeriodEnd: remote.status === "active" } });
    await prisma.auditLog.create({ data: { actorId: userId, action: "subscription.cancel_at_period_end_requested", entityType: "Subscription", entityId: subscription.id, metadata: { gatewaySubscriptionId: subscription.gatewaySubscriptionId, gatewayStatus: remote.status, currentPeriodEnd: subscription.currentPeriodEnd.toISOString() } } });
    return { ok: true, data: { cancelAtPeriodEnd: remote.status === "active" } };
  } catch (error) {
    console.error("[subscriptions] cancellation request failed", error);
    return { ok: false, error: "Razorpay could not confirm cancellation. Your subscription has not been changed." };
  }
}
