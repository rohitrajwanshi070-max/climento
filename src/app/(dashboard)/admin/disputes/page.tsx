import { AdminDisputeList } from "@/components/dashboard/admin-dispute-list";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { getAdminDisputes } from "@/features/disputes/service";
import { requireRole } from "@/lib/auth/guards";

export default async function AdminDisputesPage() {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const disputes = await getAdminDisputes();
  return (
    <DashboardHome
      roleLabel={user.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"}
      heading="Booking dispute management"
      description="Review customer disputes about creative services and record a clear administrative decision."
      nextStepTitle="Dispute review"
      nextStepDescription="Check the booking context and customer's explanation before deciding. A recorded decision does not trigger a payment gateway refund."
    >
      <AdminDisputeList disputes={disputes} />
    </DashboardHome>
  );
}
