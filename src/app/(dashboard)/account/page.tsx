import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { AccountSettings } from "@/components/auth/account-settings";
import { requireUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { ROLE_LABELS } from "@/constants/roles";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const { user } = await requireUser("/account");
  const record = await prisma.user.findUnique({
    where: { id: user.id },
    select: { name: true, email: true, phone: true, emailVerifiedAt: true },
  });
  if (!record) return null;

  return (
    <DashboardHome
      roleLabel="Account settings"
      heading="Your account"
      description="Manage your personal details, email verification and sign-in security."
      nextStepTitle="Keep your account secure"
      nextStepDescription="Use a current email address, a reachable phone number and a unique password."
    >
      <div className="mt-8 max-w-3xl">
        <AccountSettings
          name={record.name}
          email={record.email}
          phone={record.phone}
          emailVerified={record.emailVerifiedAt !== null}
          roleLabel={ROLE_LABELS[user.role]}
        />
      </div>
    </DashboardHome>
  );
}
