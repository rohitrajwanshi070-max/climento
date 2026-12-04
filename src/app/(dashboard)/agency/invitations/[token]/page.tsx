import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { AgencyInvitationAccept } from "@/components/dashboard/agency-invitation-accept";
import { AgencyInvitationRegisterForm } from "@/components/auth/agency-invitation-register-form";
import { getAgencyInvitationDetails } from "@/features/agencies/team-service";
import { getSession } from "@/lib/auth/session";

export default async function AgencyInvitationPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ registered?: string }> }) {
  const { token } = await params;
  const { registered } = await searchParams;
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) notFound();
  const invitation = await getAgencyInvitationDetails(token);
  if (!invitation) return <DashboardHome roleLabel="Agency invitation" heading="Invitation unavailable" description="This invitation may have expired, been revoked or already used." nextStepTitle="Ask the agency owner" nextStepDescription="Request a fresh invitation if you still need access." />;
  const session = await getSession();
  if (session && session.user.role === "AGENCY_MEMBER") {
    return <DashboardHome roleLabel="Agency invitation" heading="Join an agency team" description={`Signed in as ${session.user.email}. Accept only if you recognise this invitation.`} nextStepTitle={invitation.agencyName} nextStepDescription={`Invited as ${invitation.role.toLowerCase().replace(/_/g, " ")}.`}>
      <div className="mt-10 max-w-2xl rounded-2xl border border-midnight/10 bg-white p-6"><AgencyInvitationAccept token={token} /></div>
    </DashboardHome>;
  }
  if (session) return <DashboardHome roleLabel="Agency invitation" heading="Use your team-member account" description="You are signed in with a different account type. Sign out and use the email address invited by the agency owner." nextStepTitle="Account email" nextStepDescription={invitation.email}><Link href="/logout" className="font-semibold underline">Sign out</Link></DashboardHome>;
  return <DashboardHome roleLabel="Agency invitation" heading={`Join ${invitation.agencyName}`} description={`You have been invited as ${invitation.role.toLowerCase().replace(/_/g, " ")}.`} nextStepTitle="Create your team-member account" nextStepDescription="Your account will be linked only after you verify this invited email address and accept the invitation.">
    {registered ? <p role="status" className="mt-6 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">Account created. Check your email and verify the address, then sign in and reopen this invitation to accept it.</p> : <div className="mt-8 max-w-2xl rounded-2xl border border-midnight/10 bg-white p-6"><AgencyInvitationRegisterForm token={token} email={invitation.email} /></div>}
  </DashboardHome>;
}
