import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { AgencyDashboardContent } from "@/components/dashboard/agency-dashboard-content";
import { getAgencyDashboardData } from "@/features/agencies/queries";
import { requireRole } from "@/lib/auth/guards";

export default async function AgencyDashboardPage() {
  const { user } = await requireRole(["AGENCY_OWNER", "AGENCY_MEMBER"]);
  const data = await getAgencyDashboardData(user.id);

  return (
    <DashboardHome
      roleLabel="Agency"
      heading={`Welcome, ${user.name.split(" ")[0]}`}
      description="Manage your agency's public presence and keep track of its creative business workspace."
      nextStepTitle="Your agency workspace"
      nextStepDescription="Your agency profile and team overview are available below."
    >
      {data ? <AgencyDashboardContent data={data} /> : (
        <section className="mt-10 rounded-[1.6rem] border border-amber-200 bg-amber-50 p-6 sm:p-8">
          <h2 className="font-display text-xl font-extrabold text-midnight">Agency workspace not found</h2>
          <p className="mt-2 text-sm leading-6 text-slate-700">This account is not linked to an active agency. If you believe this is a mistake, contact Climento support.</p>
        </section>
      )}
    </DashboardHome>
  );
}
