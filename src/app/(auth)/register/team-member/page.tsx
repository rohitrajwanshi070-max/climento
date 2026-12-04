import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { AgencyMemberRegisterForm } from "@/components/auth/agency-member-register-form";
import { redirectIfSignedIn } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Create an agency team-member account", robots: { index: false, follow: true } };

export default async function RegisterAgencyMemberPage() {
  await redirectIfSignedIn();
  return (
    <AuthCard
      title="Join a creative team"
      subtitle="Create your CLIMENTO team-member account. Your agency owner will invite you to their workspace."
      footer={<p>Already have an account?{" "}<Link href="/login" className="font-semibold text-midnight underline underline-offset-2">Log in</Link>. Registering an agency instead?{" "}<Link href="/register/agency" className="font-semibold text-midnight underline underline-offset-2">Create an agency</Link>.</p>}
    >
      <AgencyMemberRegisterForm />
    </AuthCard>
  );
}
