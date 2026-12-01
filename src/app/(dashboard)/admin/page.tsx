import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { requireRole } from "@/lib/auth/guards";

export default async function AdminDashboardPage() {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);

  return (
    <DashboardHome
      roleLabel={user.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"}
      heading={`Welcome, ${user.name.split(" ")[0]}`}
      description="This is the protected Climento administration entry point."
      nextStepTitle="Administration tools are the next milestone"
      nextStepDescription="User management, professional verification, catalogue moderation, booking oversight, payment and refund controls, support, reports and audit logs still need to be implemented. No admin controls are exposed on this page yet."
    />
  );
}
