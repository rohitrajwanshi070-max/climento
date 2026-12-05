import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { isSameOriginRequest } from "@/lib/security/origin";
import { readJsonBody } from "@/lib/security/request-body";
import { verifyAccountSubscriptionCheckout } from "@/features/payments/subscription-service";
export const runtime = "nodejs";
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  try {
    const { user } = await assertSession(["PROVIDER", "AGENCY_OWNER"]);
    await enforceSharedRateLimit("account", user.id);
    const body = await readJsonBody(request, 2048) as { razorpay_subscription_id?: unknown; razorpay_payment_id?: unknown; razorpay_signature?: unknown } | null;
    if (!body || typeof body.razorpay_subscription_id !== "string" || typeof body.razorpay_payment_id !== "string" || typeof body.razorpay_signature !== "string" || body.razorpay_subscription_id.length > 100 || body.razorpay_payment_id.length > 100 || body.razorpay_signature.length > 200) return NextResponse.json({ error: "Invalid subscription checkout response." }, { status: 400 });
    const result = await verifyAccountSubscriptionCheckout(user.id, user.role, { subscriptionId: body.razorpay_subscription_id, paymentId: body.razorpay_payment_id, signature: body.razorpay_signature });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400, headers: { "Cache-Control": "no-store" } });
    return NextResponse.json(result.data, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const limited = error instanceof RateLimitedError;
    return NextResponse.json({ error: limited ? "Too many verification attempts. Please wait." : "Subscription verification is temporarily unavailable." }, { status: limited ? 429 : 401, headers: { "Cache-Control": "no-store" } });
  }
}
