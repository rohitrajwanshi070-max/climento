import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { requireRole } from "@/lib/auth/guards";

export default async function AgencyDashboardPage() {
  const { user } = await requireRole(["AGENCY_OWNER", "AGENCY_MEMBER"]);

  return (
    <DashboardHome
      roleLabel="Agency"
      heading={`Welcome, ${user.name.split(" ")[0]}`}
      description="Your agency workspace is reserved for your organisation and its authorised team members."
      nextStepTitle="Set up your agency workspace"
      nextStepDescription="Agency profile management, team invitations, member permissions, service packages, project assignments and booking management are planned next. They are not active yet."
    />
  );
}
