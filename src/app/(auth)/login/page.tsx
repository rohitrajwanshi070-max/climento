import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/auth/auth-card";
import { FormAlert } from "@/components/auth/form-controls";
import { LoginForm } from "@/components/auth/login-form";
import { redirectIfSignedIn } from "@/lib/auth/guards";
import { safeNextPath } from "@/lib/auth/redirect";

export const metadata: Metadata = { title: "Log in", robots: { index: false, follow: true } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  await redirectIfSignedIn();
  const params = await searchParams;
  const next = safeNextPath(params.next, "");

  return (
    <AuthCard
      title="Welcome back"
      subtitle="Log in to manage your bookings, profile and messages."
      footer={
        <p>
          New to CLIMENTO?{" "}
          <Link href="/register" className="font-semibold text-midnight underline underline-offset-2">
            Create a customer account
          </Link>{" "}
          or{" "}
          <Link href="/register/professional" className="font-semibold text-midnight underline underline-offset-2">
            join as a professional
          </Link>
          .
        </p>
      }
    >
      {params.reset ? (
        <div className="mb-5">
          <FormAlert tone="success">Your password was changed. Log in with the new one.</FormAlert>
        </div>
      ) : null}
      <LoginForm next={next || undefined} />
    </AuthCard>
  );
}
