import "server-only";
import { verifyCheckoutSignatureWithSecret, verifyWebhookSignatureWithSecret } from "@/lib/payments/signatures";
import { requireEnv } from "@/lib/env";

type RazorpayOrderResponse = { id: string; amount: number; currency: string; receipt: string; status: string };
type RazorpayPaymentResponse = { id: string; order_id: string; amount: number; currency: string; status: string; method?: string };

function credentials() {
  const keyId = requireEnv("RAZORPAY_KEY_ID");
  const keySecret = requireEnv("RAZORPAY_KEY_SECRET");
  return { keyId, authorization: `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString("base64")}` };
}

async function razorpayRequest<T>(path: string, init: RequestInit): Promise<T> {
  const { authorization } = credentials();
  const response = await fetch(`https://api.razorpay.com/v1/${path}`, {
    ...init,
    headers: {
      Authorization: authorization,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    cache: "no-store",
    // Bound gateway latency so a stalled provider cannot hold booking/payment locks indefinitely.
    signal: AbortSignal.timeout(10_000),
  });
  const payload = await response.json().catch(() => ({})) as { error?: { description?: string; reason?: string } };
  if (!response.ok) {
    throw new Error(payload.error?.description || payload.error?.reason || `Razorpay request failed (${response.status}).`);
  }
  return payload as T;
}

export function razorpayKeyId() {
  return credentials().keyId;
}

export function verifyRazorpayCheckoutSignature(orderId: string, paymentId: string, signature: string): boolean {
  const secret = requireEnv("RAZORPAY_KEY_SECRET");
  return verifyCheckoutSignatureWithSecret(orderId, paymentId, signature, secret);
}

export function verifyRazorpayWebhookSignature(rawBody: string, signature: string): boolean {
  const secret = requireEnv("RAZORPAY_WEBHOOK_SECRET");
  return verifyWebhookSignatureWithSecret(rawBody, signature, secret);
}

export function createRazorpayOrder(input: { amount: number; receipt: string; bookingId: string }) {
  return razorpayRequest<RazorpayOrderResponse>("orders", {
    method: "POST",
    body: JSON.stringify({
      amount: input.amount,
      currency: "INR",
      receipt: input.receipt.slice(0, 40),
      notes: { climento_booking_id: input.bookingId },
    }),
  });
}

export function fetchRazorpayPayment(paymentId: string) {
  return razorpayRequest<RazorpayPaymentResponse>(`payments/${encodeURIComponent(paymentId)}`, { method: "GET" });
}

export function createRazorpayContact(input: { name: string; email: string; contact: string; referenceId: string }) {
  return razorpayRequest<{ id: string }>("contacts", {
    method: "POST",
    body: JSON.stringify({ name: input.name.slice(0, 100), email: input.email, contact: input.contact, type: "vendor", reference_id: input.referenceId.slice(0, 40), notes: { platform: "Climento" } }),
  });
}

export function createRazorpayBankFundAccount(input: { contactId: string; name: string; ifsc: string; accountNumber: string }) {
  return razorpayRequest<{ id: string; entity: string; contact_id: string; account_type: string }>("fund_accounts", {
    method: "POST",
    body: JSON.stringify({ contact_id: input.contactId, account_type: "bank_account", bank_account: { name: input.name.slice(0, 100), ifsc: input.ifsc.toUpperCase(), account_number: input.accountNumber } }),
  });
}

export function createRazorpayXPayout(input: {
  idempotencyKey: string;
  fundAccountId: string;
  amountPaise: number;
  referenceId: string;
}) {
  const accountNumber = requireEnv("RAZORPAYX_ACCOUNT_NUMBER");
  return razorpayRequest<{
    id: string;
    status: string;
    amount: number;
    currency: string;
    fund_account_id: string;
    utr?: string;
    failure_reason?: string;
  }>("payouts", {
    method: "POST",
    headers: { "X-Payout-Idempotency": input.idempotencyKey },
    body: JSON.stringify({
      account_number: accountNumber,
      fund_account_id: input.fundAccountId,
      amount: input.amountPaise,
      currency: "INR",
      mode: "IMPS",
      purpose: "payout",
      queue_if_low_balance: true,
      reference_id: input.referenceId.slice(0, 40),
      narration: "Climento partner payout",
    }),
  });
}

export function createRazorpayRefund(paymentId: string, amount: number, reason: string) {
  return razorpayRequest<{ id: string; payment_id: string; amount: number; status: string }>(
    `payments/${encodeURIComponent(paymentId)}/refund`,
    { method: "POST", body: JSON.stringify({ amount, notes: { climento_reason: reason.slice(0, 200) } }) },
  );
}

export function createRazorpayPlan(input: { name: string; description: string; amountPaise: number; period: "monthly" | "yearly" }) {
  return razorpayRequest<{ id: string; period: string; interval: number; item: { amount: number; currency: string } }>("plans", {
    method: "POST",
    body: JSON.stringify({
      period: input.period,
      interval: 1,
      item: { name: input.name.slice(0, 100), amount: input.amountPaise, currency: "INR", description: input.description.slice(0, 200) },
      notes: { platform: "Climento" },
    }),
  });
}

export function createRazorpaySubscription(input: { planId: string; accountId: string; accountType: "provider" | "agency"; planCode: string; interval: "monthly" | "yearly" }) {
  return razorpayRequest<{ id: string; status: string; short_url?: string; plan_id: string }>("subscriptions", {
    method: "POST",
    body: JSON.stringify({
      plan_id: input.planId,
      total_count: input.interval === "yearly" ? 10 : 120,
      quantity: 1,
      customer_notify: 1,
      notes: { climento_account_id: input.accountId, climento_account_type: input.accountType, climento_plan_code: input.planCode },
    }),
  });
}

export function fetchRazorpaySubscription(subscriptionId: string) {
  return razorpayRequest<{ id: string; plan_id: string; status: string; current_start?: number; current_end?: number }>(`subscriptions/${encodeURIComponent(subscriptionId)}`, { method: "GET" });
}

export function cancelRazorpaySubscription(subscriptionId: string) {
  return razorpayRequest<{ id: string; status: string; cancel_at_cycle_end?: boolean }>(`subscriptions/${encodeURIComponent(subscriptionId)}/cancel`, {
    method: "POST",
    body: JSON.stringify({ cancel_at_cycle_end: 1 }),
  });
}
