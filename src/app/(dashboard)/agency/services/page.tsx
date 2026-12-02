import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { AgencyServiceCatalog } from "@/components/dashboard/agency-service-catalog";
import { listAgencyServiceCatalog } from "@/features/agencies/service-catalog";
import { requireRole } from "@/lib/auth/guards";

export default async function AgencyServicesPage() {
  const { user } = await requireRole(["AGENCY_OWNER", "AGENCY_MEMBER"]);
  const raw = await listAgencyServiceCatalog(user.id);\n  const data = raw ? { ...raw, services: raw.services.map((service) => ({ ...service, startingPrice: service.startingPrice?.toString() ?? null, packages: service.packages.map((item) => ({ ...item, price: item.price.toString() })) })) } : null;
  return <DashboardHome roleLabel="Agency" heading="Agency services" description="Create your agency's creative services, packages and transparent starting prices." nextStepTitle="Build your catalogue" nextStepDescription="Listings go through Climento review before becoming public.">
    {data ? <AgencyServiceCatalog categories={data.categories} services={data.services} /> : <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">Your account does not have permission to manage this agency catalogue.</div>}
  </DashboardHome>;
}
