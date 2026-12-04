import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { AgencyAvailabilityManager } from "@/components/dashboard/agency-availability-manager";
import { listAgencyAvailability } from "@/features/bookings/agency-availability-service";
import { requireRole } from "@/lib/auth/guards";
export default async function AgencyAvailabilityPage() {
 const {user}=await requireRole(["AGENCY_OWNER","AGENCY_MEMBER"]);
 const result=await listAgencyAvailability(user.id);
 return <DashboardHome roleLabel="Agency" heading="Agency availability" description="Publish the dates and time ranges when customers can request your agency services." nextStepTitle="Keep your agency calendar updated" nextStepDescription="Only published available slots can be selected by customers.">
  {result?<div className="mt-8"><AgencyAvailabilityManager members={result.members} slots={result.slots.map(s=>({id:s.id,startsAt:s.startsAt.toISOString(),endsAt:s.endsAt.toISOString(),status:s.status,note:s.note,memberName:s.member?.user.name??null}))}/></div>:<div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-slate-700">Your account does not have permission to manage agency availability.</div>}
 </DashboardHome>;
}
