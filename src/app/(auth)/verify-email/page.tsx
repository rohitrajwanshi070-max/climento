import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { VerifyEmailForm } from "@/components/auth/verify-email-form";

export const metadata: Metadata = { title: "Verify your email", robots: { index: false, follow: false } };

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <AuthCard title="This link is incomplete" subtitle="The email verification link is missing its security token.">
        <p className="text-slate-700">
          Please <Link href="/login" className="font-semibold text-midnight underline underline-offset-2">log in</Link> and request a new verification email if your account still needs confirmation.
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Verify your email" subtitle="Confirm your email address to secure your Climento account.">
      <VerifyEmailForm token={token} />
    </AuthCard>
  );
}
