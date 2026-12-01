import { notFound } from "next/navigation";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { SupportTicketThread } from "@/components/dashboard/support-ticket-thread";
import { getSupportTicketDetails } from "@/features/support/service";
import { requireRole } from "@/lib/auth/guards";

export default async function SupportTicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { user } = await requireRole(["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER", "ADMIN", "SUPER_ADMIN"]);
  const { id } = await params;
  const ticket = await getSupportTicketDetails(user.id, user.role, id);
  if (!ticket) notFound();
  return <DashboardHome roleLabel="Support" heading="Support request" description="Follow the conversation and keep all information about this request in one place." nextStepTitle="Support conversation" nextStepDescription="Replies are visible to you and the Climento support team.">
    <SupportTicketThread ticket={ticket} />
  </DashboardHome>;
}
