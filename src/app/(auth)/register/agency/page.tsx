import type { Metadata } from "next";
import Link from "next/link";
import { AgencyRegisterForm } from "@/components/auth/agency-register-form";
import { AuthCard } from "@/components/auth/auth-card";
import { redirectIfSignedIn } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Register an agency", robots: { index: false, follow: true } };

export default async function RegisterAgencyPage() {
  await redirectIfSignedIn();
  return (
    <AuthCard
      title="Register your agency"
      subtitle="One account for your studio or production house, with room to invite your team."
      footer={
        <p>
          Already registered?{" "}
          <Link href="/login" className="font-semibold text-midnight underline underline-offset-2">
            Log in
          </Link>
          . Working on your own?{" "}
          <Link href="/register/professional" className="font-semibold text-midnight underline underline-offset-2">
            Join as a professional
          </Link>
          . Need to join an existing agency?{" "}
          <Link href="/register/team-member" className="font-semibold text-midnight underline underline-offset-2">Register as a team member</Link>.
        </p>
      }
    >
      <AgencyRegisterForm />
    </AuthCard>
  );
}
