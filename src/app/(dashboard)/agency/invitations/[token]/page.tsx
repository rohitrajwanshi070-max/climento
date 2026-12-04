import Link from "next/link";
import { notFound } from "next/navigation";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { AgencyInvitationAccept } from "@/components/dashboard/agency-invitation-accept";
import { AgencyInvitationRegisterForm } from "@/components/auth/agency-invitation-register-form";
import { getAgencyInvitationDetails } from "@/features/agencies/team-service";
import { logoutAction } from "@/features/auth/actions";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth/session";

export default async function AgencyInvitationPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) notFound();
  const invitation = await getAgencyInvitationDetails(token);
  if (!invitation) return <DashboardHome roleLabel="Agency invitation" heading="Invitation unavailable" description="This invitation may have expired, been revoked or already used." nextStepTitle="Ask the agency owner" nextStepDescription="Request a fresh invitation if you still need access." />;
  const session = await getSession();
  if (session && session.user.role === "AGENCY_MEMBER") {
    const account = await prisma.user.findUnique({ where: { id: session.user.id }, select: { email: true, emailVerifiedAt: true } });
    if (account?.email !== invitation.email) return <DashboardHome roleLabel="Agency invitation" heading="Use the invited email address" description={`This invitation was sent to ${invitation.email}. Sign out and sign in with that account.`} nextStepTitle="Wrong account?" nextStepDescription="Your current account will not be added to this agency."><form action={logoutAction}><button className="min-h-11 rounded-full bg-midnight px-5 text-sm font-bold text-white">Sign out</button></form></DashboardHome>;
    if (!account.emailVerifiedAt) return <DashboardHome roleLabel="Agency invitation" heading="Verify your email first" description={`We sent a verification link to ${invitation.email}. The agency cannot access your account until you verify it.`} nextStepTitle={invitation.agencyName} nextStepDescription="After verification, reopen this invitation to accept it."><Link href="/account" className="font-semibold text-midnight underline">Open account settings to resend the verification email</Link></DashboardHome>;
    return <DashboardHome roleLabel="Agency invitation" heading="Join an agency team" description={`Signed in as ${account.email}. Accept only if you recognise this invitation.`} nextStepTitle={invitation.agencyName} nextStepDescription={`Invited as ${invitation.role.toLowerCase().replace(/_/g, " ")}.`}>
      <div className="mt-10 max-w-2xl rounded-2xl border border-midnight/10 bg-white p-6"><AgencyInvitationAccept token={token} /></div>
    </DashboardHome>;
  }
  if (session) return <DashboardHome roleLabel="Agency invitation" heading="Use your team-member account" description="You are signed in with a different account type. Sign out and use the email address invited by the agency owner." nextStepTitle="Invited email" nextStepDescription={invitation.email}><form action={logoutAction}><button className="min-h-11 rounded-full bg-midnight px-5 text-sm font-bold text-white">Sign out</button></form></DashboardHome>;
  if (invitation.accountExists) return <DashboardHome roleLabel="Agency invitation" heading={`Join ${invitation.agencyName}`} description={`This invitation was sent to your existing CLIMENTO team-member account: ${invitation.email}.`} nextStepTitle="Sign in to accept" nextStepDescription="After signing in and verifying this email address, reopen the invitation."><Link href={`/login?next=${encodeURIComponent(`/agency/invitations/${token}`)}`} className="inline-flex min-h-11 items-center rounded-full bg-midnight px-5 text-sm font-bold text-white">Sign in to continue</Link></DashboardHome>;
  return <DashboardHome roleLabel="Agency invitation" heading={`Join ${invitation.agencyName}`} description={`You have been invited as ${invitation.role.toLowerCase().replace(/_/g, " ")}.`} nextStepTitle="Create your team-member account" nextStepDescription="Your account will be linked only after you verify this invited email address and accept the invitation.">
    <div className="mt-8 max-w-2xl rounded-2xl border border-midnight/10 bg-white p-6"><AgencyInvitationRegisterForm token={token} email={invitation.email} /></div>
  </DashboardHome>;
}
