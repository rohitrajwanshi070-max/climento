import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { AdminPayoutOverview } from "@/components/dashboard/admin-payout-overview";
import { getAdminPayoutOverview } from "@/features/admin/payout-queries";
import { requireRole } from "@/lib/auth/guards";

export default async function AdminPayoutsPage() {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const data = await getAdminPayoutOverview();

  return (
    <DashboardHome
      roleLabel={user.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"}
      heading="Partner payouts"
      description="Review partner payables, verify bank destinations in RazorpayX and initiate payouts with two-person administrator approval."
      nextStepTitle="Payout control center"
      nextStepDescription={`${data.summary.readyCount} partner payable allocation(s) currently meet the read-only payout review checks.`}
    >
      <AdminPayoutOverview data={data} />
    </DashboardHome>
  );
}
