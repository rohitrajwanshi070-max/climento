import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { verifyRazorpayWebhookSignature } from "@/lib/payments/razorpay";
import { processRazorpayWebhookEvent } from "@/features/payments/service";
import { isValidWebhookEnvelope, isValidWebhookEventId, isSupportedRazorpayWebhookEvent } from "@/lib/payment-webhook";

export const runtime = "nodejs";

const MAX_WEBHOOK_BYTES = 1_048_576;

async function readBoundedBody(request: Request): Promise<string | null> {
  const declaredLength = request.headers.get("content-length");
  if (declaredLength && /^\d+$/.test(declaredLength) && Number(declaredLength) > MAX_WEBHOOK_BYTES) {
    return null;
  }

  const reader = request.body?.getReader();
  if (!reader) return null;

  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_WEBHOOK_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks).toString("utf8");
}

export async function POST(request: Request) {
  const rawBody = await readBoundedBody(request);
  if (rawBody === null) return NextResponse.json({ error: "Webhook body is missing or too large." }, { status: 413 });

  const signature = request.headers.get("x-razorpay-signature") ?? "";
  if (!signature) return NextResponse.json({ error: "Missing webhook signature." }, { status: 400 });

  try {
    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
    }

    let payload: unknown;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Webhook body must contain valid JSON." }, { status: 400 });
    }
    if (!isValidWebhookEnvelope(payload)) {
      return NextResponse.json({ error: "Webhook event envelope is invalid." }, { status: 400 });
    }
    const eventType = payload.event;
    if (!isSupportedRazorpayWebhookEvent(eventType)) {
      // Acknowledge signed but unsubscribed/unhandled events so the gateway does not retry forever.
      return NextResponse.json({ received: true, ignored: true });
    }
    const suppliedEventId = request.headers.get("x-razorpay-event-id");
    if (suppliedEventId !== null && !isValidWebhookEventId(suppliedEventId)) {
      return NextResponse.json({ error: "Invalid webhook event identifier." }, { status: 400 });
    }
    const eventId = suppliedEventId || createHash("sha256").update(rawBody).digest("hex");

    await processRazorpayWebhookEvent(eventId, eventType, payload as never);
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("[razorpay-webhook] processing failed", error);
    return NextResponse.json({ error: "Webhook processing failed; Razorpay may retry this event." }, { status: 500 });
  }
}
