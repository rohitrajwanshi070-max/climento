import { ProviderDashboardContent } from "@/components/dashboard/provider-dashboard-content";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { getProviderDashboardData } from "@/features/providers/queries";
import { requireRole } from "@/lib/auth/guards";

export default async function ProviderDashboardPage() {
  const { user } = await requireRole(["PROVIDER"]);
  const dashboard = await getProviderDashboardData(user.id);

  return (
    <DashboardHome
      roleLabel="Professional"
      heading={`Welcome, ${user.name.split(" ")[0]}`}
      description="Your professional workspace at a glance. Track your services, portfolio, availability and upcoming work."
      nextStepTitle="Build your professional presence"
      nextStepDescription="Manage your creative business and prepare your profile for customers across India."
    >
      <ProviderDashboardContent data={dashboard} />
    </DashboardHome>
  );
}
