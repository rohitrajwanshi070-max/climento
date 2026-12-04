import { CustomerDashboardContent } from "@/components/dashboard/customer-dashboard-content";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { getCustomerDashboardData } from "@/features/customer/queries";
import { requireRole } from "@/lib/auth/guards";

export default async function CustomerDashboardPage() {
  const { user } = await requireRole(["CUSTOMER"]);
  const dashboard = await getCustomerDashboardData(user.id);

  return (
    <DashboardHome
      roleLabel="Customer"
      heading={`Welcome, ${user.name.split(" ")[0]}`}
      description="Your Climento account at a glance. Track your bookings and continue discovering creative professionals for your next event."
      nextStepTitle="Find the right creative professional"
      nextStepDescription="Explore photographers, filmmakers, editors, studios and other creative services across India."
      showExploreLink
    >
      <CustomerDashboardContent data={dashboard} />
    </DashboardHome>
  );
}
