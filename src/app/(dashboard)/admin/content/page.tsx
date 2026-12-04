import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { AdminCmsManager } from "@/components/dashboard/admin-cms-manager";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export default async function AdminContentPage() {
  await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const pages = await prisma.cmsPage.findMany({
    orderBy: { updatedAt: "desc" },
    take: 100,
    select: { id: true, slug: true, title: true, body: true, seoTitle: true, seoDescription: true, status: true, updatedAt: true },
  });
  return (
    <DashboardHome roleLabel="Administrator" heading="Content management" description="Draft and maintain structured website content with SEO metadata and publication status." nextStepTitle="Keep public information current" nextStepDescription="Review legal, help and marketplace information before publishing changes.">
      <AdminCmsManager pages={pages} />
    </DashboardHome>
  );
}
