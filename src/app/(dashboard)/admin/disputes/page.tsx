import Link from "next/link";
import { AdminDisputeList } from "@/components/dashboard/admin-dispute-list";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { getAdminDisputes } from "@/features/disputes/service";
import { requireRole } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export default async function AdminDisputesPage() {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const disputes = await getAdminDisputes();
  const active = disputes.filter((item) => item.status === "OPEN" || item.status === "UNDER_REVIEW").length;
  const urgent = disputes.filter((item) => item.attention === "URGENT").length;
  const financialHold = disputes.filter((item) => item.status === "RESOLVED_FOR_CUSTOMER" && !item.financialReconciledAt).length;
  return (
    <DashboardHome
      roleLabel={user.role === "SUPER_ADMIN" ? "Super admin" : "Administrator"}
      heading="Booking dispute management"
      description="Review customer disputes about creative services and record a clear administrative decision."
      nextStepTitle="Dispute review"
      nextStepDescription={`${active} active case(s), ${urgent} urgent case(s) and ${financialHold} customer-favour case(s) awaiting financial reconciliation.`}
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-3 text-sm">
          <span className="rounded-full bg-slate-100 px-3 py-2 font-semibold text-slate-700">{active} active</span>
          <span className="rounded-full bg-rose-50 px-3 py-2 font-semibold text-rose-700">{urgent} urgent</span>
          <span className="rounded-full bg-amber-50 px-3 py-2 font-semibold text-amber-800">{financialHold} financial holds</span>
        </div>
        <Link href="/admin/disputes/export" className="inline-flex min-h-10 items-center rounded-full bg-midnight px-4 text-sm font-bold text-white hover:bg-midnight-raised">Export dispute register CSV</Link>
      </div>
      <AdminDisputeList disputes={disputes} />
    </DashboardHome>
  );
}
