import { notFound } from "next/navigation";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { AgencyInvitationAccept } from "@/components/dashboard/agency-invitation-accept";
import { requireRole } from "@/lib/auth/guards";

export default async function AgencyInvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { user } = await requireRole(["AGENCY_MEMBER"]);
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) notFound();
  return <DashboardHome roleLabel="Agency invitation" heading="Join an agency team" description={`Signed in as ${user.email}. Accept only if you recognise this agency invitation.`} nextStepTitle="Invitation" nextStepDescription="Your account email must match the address the agency owner invited.">
    <div className="mt-10 max-w-2xl rounded-2xl border border-midnight/10 bg-white p-6"><AgencyInvitationAccept token={token} /></div>
  </DashboardHome>;
}
