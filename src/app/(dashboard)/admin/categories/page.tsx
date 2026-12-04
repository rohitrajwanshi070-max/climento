import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { AdminCategoryManager } from "@/components/dashboard/admin-category-manager";
import { listAdminCategories } from "@/features/services/category-admin-service";
import { requireRole } from "@/lib/auth/guards";

export default async function AdminCategoriesPage() {
  await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const categories = await listAdminCategories();
  return (
    <DashboardHome roleLabel="Administrator" heading="Category management" description="Manage the database-driven creative services catalogue used across provider onboarding, discovery and search." nextStepTitle="Catalogue controls" nextStepDescription="Create categories, control public visibility and feature relevant service types. Existing bookings and service records are preserved when a category is hidden.">
      <AdminCategoryManager categories={categories} />
    </DashboardHome>
  );
}
