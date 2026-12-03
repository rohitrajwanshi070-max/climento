import { notFound } from "next/navigation";
import { CustomerBookingDetails } from "@/components/dashboard/customer-booking-details";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { getCustomerBookingDetails } from "@/features/customer/booking-queries";
import { requireRole } from "@/lib/auth/guards";

export default async function CustomerBookingDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { user } = await requireRole(["CUSTOMER"]);
  const { id } = await params;
  const booking = await getCustomerBookingDetails(user.id, id);

  if (!booking) notFound();

  return (
    <DashboardHome
      roleLabel="Customer"
      heading="Booking details"
      description="Review your event information, booking status, payment summary and every recorded update."
      nextStepTitle="Keep your event details up to date"
      nextStepDescription="Use this page to review your booking and its latest status. Contact the professional if you need to confirm event arrangements."
    >
      <CustomerBookingDetails booking={booking} />
    </DashboardHome>
  );
}
