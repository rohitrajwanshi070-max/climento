import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { AdminSupportInbox } from "@/components/dashboard/admin-support-inbox";
import { getSupportTickets } from "@/features/support/service";
import { requireRole } from "@/lib/auth/guards";

export default async function AdminSupportPage() {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const tickets = await getSupportTickets(user.id, user.role);
  return <DashboardHome roleLabel={user.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"} heading="Support management" description="Review customer and professional requests and respond from the ticket conversation." nextStepTitle="Support operations" nextStepDescription="Open a request to reply, assign yourself and update its status.">
    <AdminSupportInbox tickets={tickets} />
  </DashboardHome>;
}
