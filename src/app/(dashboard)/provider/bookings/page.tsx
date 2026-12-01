import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { ProviderBookingInbox } from "@/components/dashboard/provider-booking-inbox";
import { getProviderBookings } from "@/features/bookings/provider-queries";
import { requireRole } from "@/lib/auth/guards";

export default async function ProviderBookingsPage() {
  const { user } = await requireRole(["PROVIDER"]);
  const bookings = await getProviderBookings(user.id);

  return (
    <DashboardHome
      roleLabel="Professional"
      heading="Booking requests"
      description="Review customer requests, check the event details and manage the bookings sent to your professional account."
      nextStepTitle="Your booking inbox"
      nextStepDescription="New booking requests from customers will appear here."
    >
      <ProviderBookingInbox bookings={bookings} />
    </DashboardHome>
  );
}
