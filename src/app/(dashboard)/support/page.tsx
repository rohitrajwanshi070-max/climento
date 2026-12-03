import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { SupportCenter } from "@/components/dashboard/support-center";
import { getSupportTickets } from "@/features/support/service";
import { requireRole } from "@/lib/auth/guards";

export default async function SupportPage({ searchParams }: { searchParams: Promise<{ bookingId?: string }> }) {
  const { user } = await requireRole(["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER", "ADMIN", "SUPER_ADMIN"]);
  const params = await searchParams;
  const tickets = await getSupportTickets(user.id, user.role);
  return <DashboardHome roleLabel="Support" heading="Climento support" description="Create a request, share the details and follow every reply from the Climento support team." nextStepTitle="We're here to help" nextStepDescription="Your support requests and replies stay together in one place.">
    <SupportCenter tickets={tickets} bookingId={params.bookingId ?? ""} />
  </DashboardHome>;
}
