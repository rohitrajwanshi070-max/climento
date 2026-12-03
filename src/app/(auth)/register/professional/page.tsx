import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { ProfessionalRegisterForm } from "@/components/auth/professional-register-form";
import { redirectIfSignedIn } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Join as a professional", robots: { index: false, follow: true } };

export default async function RegisterProfessionalPage() {
  await redirectIfSignedIn();
  return (
    <AuthCard
      title="Join as a professional"
      subtitle="Create your profile, add your portfolio and packages, and start receiving booking requests."
      footer={
        <p>
          Already registered?{" "}
          <Link href="/login" className="font-semibold text-midnight underline underline-offset-2">
            Log in
          </Link>
          . Running a team?{" "}
          <Link href="/register/agency" className="font-semibold text-midnight underline underline-offset-2">
            Register an agency
          </Link>
          .
        </p>
      }
    >
      <ProfessionalRegisterForm />
    </AuthCard>
  );
}
