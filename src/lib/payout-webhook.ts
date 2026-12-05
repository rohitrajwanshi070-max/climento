export type PayoutWebhookStatus = "PENDING" | "PROCESSING" | "PAID" | "FAILED" | "ON_HOLD";
export type PayoutWebhookResultStatus = "PROCESSING" | "PAID" | "FAILED" | "ON_HOLD";

export interface RazorpayPayoutEntity {
  id?: string;
  status?: string;
  amount?: number;
  currency?: string;
  fund_account_id?: string;
  failure_reason?: string;
  utr?: string | null;
}

const EVENT_STATUS: Record<string, PayoutWebhookResultStatus> = {
  "payout.queued": "PROCESSING",
  "payout.initiated": "PROCESSING",
  "payout.processed": "PAID",
  "payout.failed": "FAILED",
  "payout.reversed": "ON_HOLD",
};

const GATEWAY_STATUS: Record<string, string[]> = {
  "payout.queued": ["queued"],
  "payout.initiated": ["processing", "initiated"],
  "payout.processed": ["processed"],
  "payout.failed": ["failed", "rejected"],
  "payout.reversed": ["reversed"],
};

/** Validate the minimum identity and money fields before a signed event is matched to a reservation. */
export function isValidRazorpayPayoutEntity(value: RazorpayPayoutEntity | undefined): value is RazorpayPayoutEntity & {
  id: string;
  status: string;
  amount: number;
  currency: "INR";
  fund_account_id: string;
} {
  return Boolean(
    value
    && typeof value.id === "string"
    && value.id.length > 0
    && value.id.length <= 128
    && value.id.trim() === value.id
    && typeof value.status === "string"
    && value.status.length <= 32
    && Number.isSafeInteger(value.amount)
    && (value.amount ?? 0) > 0
    && value.currency === "INR"
    && typeof value.fund_account_id === "string"
    && value.fund_account_id.length > 0
    && value.fund_account_id.length <= 128
    && value.fund_account_id.trim() === value.fund_account_id
  );
}

export function matchesRazorpayPayoutReservation(input: {
  gatewayAmountPaise: number;
  gatewayCurrency: string;
  gatewayFundAccountId: string;
  reservedAmountPaise: bigint;
  reservedCurrency: string;
  reservedFundAccountId: string | null | undefined;
}): boolean {
  return Number.isSafeInteger(input.gatewayAmountPaise)
    && input.gatewayAmountPaise > 0
    && input.gatewayCurrency === "INR"
    && input.reservedCurrency === input.gatewayCurrency
    && input.reservedAmountPaise === BigInt(input.gatewayAmountPaise)
    && Boolean(input.reservedFundAccountId)
    && input.reservedFundAccountId === input.gatewayFundAccountId;
}

export function resolveRazorpayPayoutTransition(input: {
  eventType: string;
  gatewayStatus: string;
  currentStatus: PayoutWebhookStatus;
}): { nextStatus: PayoutWebhookResultStatus; duplicate: boolean; reversalAfterPaid: boolean } | null {
  const nextStatus = EVENT_STATUS[input.eventType];
  const expectedGatewayStatuses = GATEWAY_STATUS[input.eventType];
  if (!nextStatus || !expectedGatewayStatuses?.includes(input.gatewayStatus.toLowerCase())) return null;

  const duplicate =
    (input.currentStatus === "PAID" && nextStatus === "PAID")
    || (input.currentStatus === "FAILED" && nextStatus === "FAILED")
    || (input.currentStatus === "ON_HOLD" && nextStatus === "ON_HOLD");
  if (duplicate) return { nextStatus, duplicate: true, reversalAfterPaid: false };

  const reversalAfterPaid = input.currentStatus === "PAID" && nextStatus === "ON_HOLD";
  if (reversalAfterPaid) return { nextStatus, duplicate: false, reversalAfterPaid: true };

  if (input.currentStatus !== "PENDING" && input.currentStatus !== "PROCESSING") return null;
  return { nextStatus, duplicate: false, reversalAfterPaid: false };
}


/**
 * A create-transfer HTTP response only acknowledges the request. Even a
 * response that says "processed" or "failed" is not the signed lifecycle
 * event used by Climento to post financial ledger movements.
 */
export function resolvePayoutCreateResponseStatus(gatewayStatus: string): "PROCESSING" | null {
  const status = gatewayStatus.trim().toLowerCase();
  return ["queued", "processing", "pending", "initiated", "processed", "failed", "rejected"].includes(status)
    ? "PROCESSING"
    : null;
}
