import Link from "next/link";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { ProviderPortfolioManager } from "@/components/dashboard/provider-portfolio-manager";
import { listProviderPortfolios } from "@/features/providers/portfolio-service";
import { requireRole } from "@/lib/auth/guards";

export default async function ProviderPortfolioPage() {
  const { user } = await requireRole(["PROVIDER"]);
  const projects = await listProviderPortfolios(user.id);
  return (
    <DashboardHome roleLabel="Professional" heading="Your portfolio" description="Show customers the real work behind your creative business." nextStepTitle="Build your creative showcase" nextStepDescription="Organise wedding stories, films and photography projects in one place.">
      <div className="mt-8">
        <ProviderPortfolioManager projects={projects.map((project) => ({ ...project, eventDate: project.eventDate?.toISOString() ?? null, createdAt: project.createdAt.toISOString() }))} />
      </div>
    </DashboardHome>
  );
}
