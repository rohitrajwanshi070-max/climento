import Link from "next/link";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { ProviderServiceCatalog } from "@/components/dashboard/provider-service-catalog";
import { listProviderServiceCatalog } from "@/features/providers/service-catalog-service";
import { requireRole } from "@/lib/auth/guards";

export default async function ProviderServicesPage() {
  const { user } = await requireRole(["PROVIDER"]);
  const catalog = await listProviderServiceCatalog(user.id);
  return (
    <DashboardHome
      roleLabel="Professional"
      heading="Services & packages"
      description="Create clear service listings, set your prices and show customers exactly what each package includes."
      nextStepTitle="Turn your creative skills into clear offers"
      nextStepDescription="Build service listings and packages customers can compare before requesting a booking."
    >
      <div className="mt-8">
        <ProviderServiceCatalog
          categories={catalog.categories}
          services={catalog.services.map((service) => ({
            ...service,
            startingPrice: service.startingPrice?.toString() ?? null,
            packages: service.packages.map((item) => ({
              ...item,
              price: item.price.toString(),
              durationHours: item.durationHours?.toString() ?? null,
              addOns: item.addOns.map((addOn) => ({ ...addOn, price: addOn.price.toString() })),
            })),
          }))}
        />
      </div>
    </DashboardHome>
  );
}
