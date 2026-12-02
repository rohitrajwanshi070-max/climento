import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { CatalogueModerationList } from "@/components/dashboard/catalogue-moderation-list";
import { getPendingCatalogueServices } from "@/features/providers/service-catalog-service";
import { requireRole } from "@/lib/auth/guards";

export default async function AdminCataloguePage() {
  await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const listings = await getPendingCatalogueServices();
  return (
    <DashboardHome roleLabel="Administrator" heading="Catalogue moderation" description="Review professional and agency service listings before they become visible in Climento search." nextStepTitle="Pending service listings" nextStepDescription={`${listings.length} listing(s) are waiting for a moderation decision.`}>
      <CatalogueModerationList listings={listings} />
    </DashboardHome>
  );
}
