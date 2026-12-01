import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { requireRole } from "@/lib/auth/guards";

export default async function CustomerDashboardPage() {
  const { user } = await requireRole(["CUSTOMER"]);

  return (
    <DashboardHome
      roleLabel="Customer"
      heading={`Welcome, ${user.name.split(" ")[0]}`}
      description="Your personal space on Climento. Discover creative professionals and keep your upcoming work organised as marketplace features roll out."
      nextStepTitle="Find the right creative professional"
      nextStepDescription="Start with the service catalogue to explore photography, films, editing and other creative services. Booking management will be added in the next development stage."
      showExploreLink
    />
  );
}
