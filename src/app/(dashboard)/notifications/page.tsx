import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { NotificationsContent } from "@/components/dashboard/notifications-content";
import { getUserNotifications } from "@/features/notifications/queries";
import { requireRole } from "@/lib/auth/guards";

export default async function NotificationsPage() {
  const { user } = await requireRole(["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER", "ADMIN", "SUPER_ADMIN"]);
  const data = await getUserNotifications(user.id);

  return (
    <DashboardHome
      roleLabel="Account"
      heading="Your notifications"
      description="Stay informed about booking requests, decisions and important updates to your Climento account."
      nextStepTitle="Stay up to date"
      nextStepDescription="Important activity from your Climento account will appear here."
    >
      <NotificationsContent notifications={data.notifications} unreadCount={data.unreadCount} />
    </DashboardHome>
  );
}
