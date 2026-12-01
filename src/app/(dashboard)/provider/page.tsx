import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { requireRole } from "@/lib/auth/guards";

export default async function ProviderDashboardPage() {
  const { user } = await requireRole(["PROVIDER"]);

  return (
    <DashboardHome
      roleLabel="Professional"
      heading={`Welcome, ${user.name.split(" ")[0]}`}
      description="This is the starting point for your Climento professional account."
      nextStepTitle="Build your professional presence"
      nextStepDescription="Your next workspace modules will let you complete your public profile, upload portfolio work, create service packages, set availability and receive booking requests. These tools are not active yet."
    />
  );
}
