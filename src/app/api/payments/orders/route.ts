import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceRateLimit } from "@/lib/auth/limits";
import { createBookingPaymentOrder } from "@/features/payments/service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const { user } = await assertSession(["CUSTOMER"]);
    enforceRateLimit("account", user.id);
    const body = await request.json().catch(() => null) as { bookingId?: unknown } | null;
    if (!body || typeof body.bookingId !== "string" || body.bookingId.length > 100) return NextResponse.json({ error: "A valid booking is required." }, { status: 400 });
    const result = await createBookingPaymentOrder(user.id, body.bookingId);
    return result.ok ? NextResponse.json(result.data) : NextResponse.json({ error: result.error }, { status: 400 });
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number((error as { status: number }).status) : 500;
    return NextResponse.json({ error: status === 401 ? "Sign in to continue." : "We couldn't start checkout." }, { status });
  }
}
