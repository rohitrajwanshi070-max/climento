import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { verifyCustomerCheckout } from "@/features/payments/service";
import { isSameOriginRequest } from "@/lib/security/origin";
import { readJsonBody } from "@/lib/security/request-body";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  try {
    const { user } = await assertSession(["CUSTOMER"]);
    await enforceSharedRateLimit("account", user.id);
    const body = await readJsonBody(request, 4_096) as Record<string, unknown> | null;
    if (!body || typeof body.razorpay_order_id !== "string" || body.razorpay_order_id.length > 128 ||
      typeof body.razorpay_payment_id !== "string" || body.razorpay_payment_id.length > 128 ||
      typeof body.razorpay_signature !== "string" || body.razorpay_signature.length > 256) {
      return NextResponse.json({ error: "Payment verification details are incomplete." }, { status: 400 });
    }
    const result = await verifyCustomerCheckout(user.id, { orderId: body.razorpay_order_id, paymentId: body.razorpay_payment_id, signature: body.razorpay_signature });
    return result.ok ? NextResponse.json(result.data, { headers: { "Cache-Control": "private, no-store" } }) : NextResponse.json({ error: result.error }, { status: 400 });
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number((error as { status: number }).status) : 500;
    return NextResponse.json({ error: status === 401 ? "Sign in to continue." : "Payment verification is temporarily unavailable." }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
