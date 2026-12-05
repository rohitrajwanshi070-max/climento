import { ProviderDashboardContent } from "@/components/dashboard/provider-dashboard-content";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { VerificationRequestForm } from "@/components/dashboard/verification-request-form";
import { SubscriptionPlansCheckout } from "@/components/dashboard/subscription-plans-checkout";
import { getAccountSubscription, getSubscriptionPlansForAccount } from "@/features/payments/subscription-service";
import { getProviderDashboardData } from "@/features/providers/queries";
import { getVerificationRequestForAccount } from "@/features/verification/service";
import { requireRole } from "@/lib/auth/guards";

export default async function ProviderDashboardPage() {
  const { user } = await requireRole(["PROVIDER"]);
  const [dashboard, verificationRequest, plans, subscription] = await Promise.all([
    getProviderDashboardData(user.id),
    getVerificationRequestForAccount(user.id, user.role),
    getSubscriptionPlansForAccount(),
    getAccountSubscription(user.id, user.role),
  ]);
  return (
    <DashboardHome roleLabel="Professional" heading={`Welcome, ${user.name.split(" ")[0]}`} description="Your professional workspace at a glance. Track your services, portfolio, availability and upcoming work." nextStepTitle="Build your professional presence" nextStepDescription="Manage your creative business and prepare your profile for customers across India.">
      <ProviderDashboardContent data={dashboard} />
      {dashboard.profileExists ? <><div className="mt-8"><VerificationRequestForm latestRequest={verificationRequest} /></div><div className="mt-8"><SubscriptionPlansCheckout plans={plans.map((plan) => ({ ...plan, priceMonthly: plan.priceMonthly.toString(), priceYearly: plan.priceYearly?.toString() ?? null }))} currentSubscription={subscription} /></div></> : null}
    </DashboardHome>
  );
}
