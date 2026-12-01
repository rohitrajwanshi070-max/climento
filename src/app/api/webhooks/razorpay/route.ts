import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { verifyRazorpayWebhookSignature } from "@/lib/payments/razorpay";
import { processRazorpayWebhookEvent } from "@/features/payments/service";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-razorpay-signature") ?? "";
  if (!signature) return NextResponse.json({ error: "Missing webhook signature." }, { status: 400 });
  try {
    if (!verifyRazorpayWebhookSignature(rawBody, signature)) return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
    const payload = JSON.parse(rawBody) as { event?: unknown };
    const eventType = typeof payload.event === "string" ? payload.event : "unknown";
    const eventId = request.headers.get("x-razorpay-event-id") || createHash("sha256").update(rawBody).digest("hex");
    await processRazorpayWebhookEvent(eventId, eventType, payload as never);
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[razorpay-webhook] processing failed", error);
    return NextResponse.json({ error: "Webhook processing failed; Razorpay may retry this event." }, { status: 500 });
  }
}
