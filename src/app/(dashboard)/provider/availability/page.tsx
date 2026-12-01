import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { ProviderAvailabilityManager } from "@/components/dashboard/provider-availability-manager";
import { listProviderAvailability } from "@/features/providers/availability-service";
import { requireRole } from "@/lib/auth/guards";

export default async function ProviderAvailabilityPage() {
  const { user } = await requireRole(["PROVIDER"]);
  const result = await listProviderAvailability(user.id);
  return (
    <DashboardHome
      roleLabel="Professional"
      heading="Availability calendar"
      description="Set the dates and times when customers can request your services, or block time when you are unavailable."
      nextStepTitle="Keep your calendar up to date"
      nextStepDescription="Add available time slots and block personal dates so customers can plan bookings more confidently."
    >
      <div className="mt-8">
        <ProviderAvailabilityManager
          slots={result.slots.map((slot) => ({
            id: slot.id,
            startsAt: slot.startsAt.toISOString(),
            endsAt: slot.endsAt.toISOString(),
            status: slot.status,
            note: slot.note,
          }))}
        />
      </div>
    </DashboardHome>
  );
}
