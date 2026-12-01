import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { VerifyEmailForm } from "@/components/auth/verify-email-form";

export const metadata: Metadata = { title: "Verify your email", robots: { index: false, follow: false } };

export default async function VerifyEmailPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <AuthCard title="This link is not valid" subtitle="The verification link is incomplete.">
        <p className="text-slate-700">
          Log in and open your{" "}
          <Link href="/account" className="font-semibold text-midnight underline underline-offset-2">
            account page
          </Link>{" "}
          to get a new link.
        </p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Verify your email" subtitle="One click and your email address is confirmed.">
      <VerifyEmailForm token={token} />
    </AuthCard>
  );
}
