import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceRateLimit } from "@/lib/auth/limits";
import { verifyCustomerCheckout } from "@/features/payments/service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const { user } = await assertSession(["CUSTOMER"]);
    enforceRateLimit("account", user.id);
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    if (!body || typeof body.razorpay_order_id !== "string" || typeof body.razorpay_payment_id !== "string" || typeof body.razorpay_signature !== "string") {
      return NextResponse.json({ error: "Payment verification details are incomplete." }, { status: 400 });
    }
    const result = await verifyCustomerCheckout(user.id, { orderId: body.razorpay_order_id, paymentId: body.razorpay_payment_id, signature: body.razorpay_signature });
    return result.ok ? NextResponse.json(result.data) : NextResponse.json({ error: result.error }, { status: 400 });
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number((error as { status: number }).status) : 500;
    return NextResponse.json({ error: status === 401 ? "Sign in to continue." : "Payment verification is temporarily unavailable." }, { status });
  }
}
