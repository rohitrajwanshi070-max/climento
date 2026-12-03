import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { AdminPromotionManager } from "@/components/dashboard/admin-promotion-manager";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export default async function AdminPromotionsPage() {
  await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const rows = await prisma.promotion.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true, code: true, description: true, discountType: true, value: true,
      maxDiscount: true, minBookingAmount: true, startsAt: true, endsAt: true,
      usageLimit: true, usedCount: true, isActive: true,
    },
  });
  const promotions = rows.map((row) => ({
    ...row,
    value: row.value.toString(),
    maxDiscount: row.maxDiscount?.toString() ?? null,
    minBookingAmount: row.minBookingAmount?.toString() ?? null,
  }));
  return (
    <DashboardHome roleLabel="Administrator" heading="Promotions & campaigns" description="Create and manage booking promotion codes with limits, date windows and auditable activation controls." nextStepTitle="Campaign controls" nextStepDescription="Use short, unique codes and set clear usage limits for each offer.">
      <AdminPromotionManager promotions={promotions} />
    </DashboardHome>
  );
}
