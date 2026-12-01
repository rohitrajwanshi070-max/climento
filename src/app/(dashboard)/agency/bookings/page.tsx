import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { AgencyBookingInbox } from "@/components/dashboard/agency-booking-inbox";
import { getAgencyBookingWorkspace } from "@/features/bookings/agency-queries";
import { requireRole } from "@/lib/auth/guards";
export default async function AgencyBookingsPage() {
 const {user}=await requireRole(["AGENCY_OWNER","AGENCY_MEMBER"]);
 const data=await getAgencyBookingWorkspace(user.id);
 return <DashboardHome roleLabel="Agency" heading="Agency bookings" description="Review customer booking requests and coordinate accepted projects with your team." nextStepTitle="Agency booking desk" nextStepDescription="Manage requests, decisions and team assignments from one workspace.">
  {data?<AgencyBookingInbox bookings={data.bookings} members={data.members} canManage={data.canManage}/>:<div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-slate-700">Your account does not have permission to view this agency's bookings.</div>}
 </DashboardHome>;
}
