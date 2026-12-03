import { notFound } from "next/navigation";
import { BookingChat } from "@/components/dashboard/booking-chat";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { getBookingConversation } from "@/features/messaging/service";
import { requireRole } from "@/lib/auth/guards";

export default async function BookingMessagesPage({
  params,
}: {
  params: Promise<{ bookingId: string }>;
}) {
  const { user } = await requireRole(["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER"]);
  const { bookingId } = await params;
  const conversation = await getBookingConversation(user.id, bookingId);
  if (!conversation) notFound();

  return (
    <DashboardHome
      roleLabel="Private booking chat"
      heading="Booking messages"
      description="Coordinate event details directly with the customer or professional assigned to this booking."
      nextStepTitle="Keep everything in one place"
      nextStepDescription="Your messages stay connected to this booking."
    >
      <BookingChat data={conversation} backHref={user.role === "CUSTOMER" ? `/customer/bookings/${bookingId}` : user.role === "PROVIDER" ? "/provider/bookings" : "/agency/bookings"} />
    </DashboardHome>
  );
}
