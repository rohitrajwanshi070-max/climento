import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false, follow: false } };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <AuthCard title="This link is not valid" subtitle="The reset link is incomplete. Request a new one and try again.">
        <Link href="/forgot-password" className="font-semibold text-midnight underline underline-offset-2">
          Request a new link
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Choose a new password" subtitle="Pick a password you have not used before. You will be logged out on your other devices.">
      <ResetPasswordForm token={token} />
    </AuthCard>
  );
}
