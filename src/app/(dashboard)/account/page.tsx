import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { AccountSettings } from "@/components/auth/account-settings";
import { requireUser } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const { user } = await requireUser("/account");
  const record = await prisma.user.findUnique({
    where: { id: user.id },
    select: { name: true, email: true, phone: true, phoneVerifiedAt: true, smsNotificationsEnabled: true, whatsappNotificationsEnabled: true, emailVerifiedAt: true, customer: { select: { marketingOptIn: true } } },
  });
  if (!record) return null;

  const roleLabel = ({ CUSTOMER: "Customer", PROVIDER: "Professional", AGENCY_OWNER: "Agency owner", AGENCY_MEMBER: "Agency team member", ADMIN: "Administrator", SUPER_ADMIN: "Super administrator" } as const)[user.role];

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
          phoneVerifiedAt={record.phoneVerifiedAt}
          smsNotificationsEnabled={record.smsNotificationsEnabled}
          whatsappNotificationsEnabled={record.whatsappNotificationsEnabled}
          emailVerified={record.emailVerifiedAt !== null}
          roleLabel={roleLabel}
          marketingOptIn={user.role === "CUSTOMER" ? record.customer?.marketingOptIn ?? false : null}
        />
      </div>
    </DashboardHome>
  );
}
