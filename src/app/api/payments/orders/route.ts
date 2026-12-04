import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { createBookingPaymentOrder } from "@/features/payments/service";
import { isSameOriginRequest } from "@/lib/security/origin";
import { readJsonBody } from "@/lib/security/request-body";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  try {
    const { user } = await assertSession(["CUSTOMER"]);
    await enforceSharedRateLimit("account", user.id);
    const body = await readJsonBody(request, 4_096) as { bookingId?: unknown } | null;
    if (!body || typeof body.bookingId !== "string" || body.bookingId.length < 1 || body.bookingId.length > 100) {
      return NextResponse.json({ error: "A valid booking is required." }, { status: 400 });
    }
    const result = await createBookingPaymentOrder(user.id, body.bookingId);
    return result.ok ? NextResponse.json(result.data, { headers: { "Cache-Control": "private, no-store" } }) : NextResponse.json({ error: result.error }, { status: 400 });
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number((error as { status: number }).status) : 500;
    return NextResponse.json({ error: status === 401 ? "Sign in to continue." : "We couldn't start checkout." }, { status, headers: { "Cache-Control": "no-store" } });
  }
}
