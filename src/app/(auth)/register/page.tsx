import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { CustomerRegisterForm } from "@/components/auth/customer-register-form";
import { redirectIfSignedIn } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Create an account", robots: { index: false, follow: true } };

export default async function RegisterPage() {
  await redirectIfSignedIn();
  return (
    <AuthCard
      title="Create your account"
      subtitle="Find and book photographers, videographers and editors."
      footer={
        <div className="space-y-2">
          <p>
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-midnight underline underline-offset-2">
              Log in
            </Link>
          </p>
          <p>
            Offer creative services?{" "}
            <Link href="/register/professional" className="font-semibold text-midnight underline underline-offset-2">
              Join as a professional
            </Link>{" "}
            or{" "}
            <Link href="/register/agency" className="font-semibold text-midnight underline underline-offset-2">
              register an agency
            </Link>
            . Need to join an existing studio?{" "}
            <Link href="/register/team-member" className="font-semibold text-midnight underline underline-offset-2">Create a team-member account</Link>.
          </p>
        </div>
      }
    >
      <CustomerRegisterForm />
    </AuthCard>
  );
}
