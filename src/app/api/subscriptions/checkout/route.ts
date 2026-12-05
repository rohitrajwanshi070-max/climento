import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { isSameOriginRequest } from "@/lib/security/origin";
import { readJsonBody } from "@/lib/security/request-body";
import { createAccountSubscriptionCheckout } from "@/features/payments/subscription-service";
export const runtime = "nodejs";
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  try {
    const { user } = await assertSession(["PROVIDER", "AGENCY_OWNER"]);
    if (!user.emailVerified) return NextResponse.json({ error: "Verify your email before purchasing a plan." }, { status: 403 });
    await enforceSharedRateLimit("account", user.id);
    const body = await readJsonBody(request, 2048) as { planId?: unknown; interval?: unknown } | null;
    if (!body || typeof body.planId !== "string" || body.planId.length > 64 || !["monthly", "yearly"].includes(String(body.interval))) return NextResponse.json({ error: "Choose a valid subscription plan and billing interval." }, { status: 400 });
    const result = await createAccountSubscriptionCheckout(user.id, user.role, body.planId, body.interval as "monthly" | "yearly");
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 409, headers: { "Cache-Control": "no-store" } });
    return NextResponse.json(result.data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const limited = error instanceof RateLimitedError;
    return NextResponse.json({ error: limited ? "Too many subscription attempts. Please wait." : "Please sign in and try again." }, { status: limited ? 429 : 401, headers: { "Cache-Control": "no-store" } });
  }
}
