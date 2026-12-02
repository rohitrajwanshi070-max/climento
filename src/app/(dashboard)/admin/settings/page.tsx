import Link from "next/link";
import { AdminPlatformSettings } from "@/components/dashboard/admin-platform-settings";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { getPlatformSettings } from "@/features/admin/platform-settings";
import { requireRole } from "@/lib/auth/guards";

export default async function AdminSettingsPage() {
  const { user } = await requireRole(["SUPER_ADMIN"]);
  const settings = await getPlatformSettings();

  return (
    <DashboardHome
      roleLabel="Super admin"
      heading="Platform settings"
      description="Control the default commission and booking deposit used when new customers request a booking."
      nextStepTitle="Changes are prospective only"
      nextStepDescription="The commission rate and deposit percentage are copied into each new booking. Saving a new default never rewrites an existing booking or its financial ledger."
    >
      <div className="mt-6">
        <Link href="/admin" className="inline-flex min-h-10 items-center rounded-full border border-midnight/15 px-4 text-sm font-bold text-midnight hover:bg-ivory">Back to administration</Link>
      </div>
      <AdminPlatformSettings commissionPercent={settings.commissionPercent} depositPercent={settings.depositPercent} />
      <p className="mt-4 max-w-3xl text-xs leading-5 text-slate-500">
        Provider-specific commission overrides, where configured, continue to take priority over the platform default. These settings do not enable provider bank transfers or change payout status.
      </p>
      {settings.updatedAt ? <p className="mt-2 text-xs text-slate-500">Last updated: {settings.updatedAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST</p> : null}
    </DashboardHome>
  );
}
