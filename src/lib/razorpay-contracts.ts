export type RazorpayOrderContract = { id?: unknown; amount?: unknown; currency?: unknown; status?: unknown };
export type RazorpayRefundContract = { id?: unknown; payment_id?: unknown; amount?: unknown; status?: unknown };

export function isValidRazorpayOrderResponse(input: RazorpayOrderContract, expectedAmountPaise: number): boolean {
  return typeof input.id === "string"
    && input.id.length > 0
    && Number.isSafeInteger(input.amount)
    && input.amount === expectedAmountPaise
    && input.currency === "INR"
    && input.status === "created"
    && Number.isSafeInteger(expectedAmountPaise)
    && expectedAmountPaise >= 100;
}

export function isValidRazorpayRefundResponse(input: RazorpayRefundContract, expected: {
  paymentId: string;
  amountPaise: number;
}): boolean {
  return typeof input.id === "string"
    && input.id.length > 0
    && input.payment_id === expected.paymentId
    && Number.isSafeInteger(input.amount)
    && input.amount === expected.amountPaise
    && (input.status === "pending" || input.status === "processed")
    && Number.isSafeInteger(expected.amountPaise)
    && expected.amountPaise > 0;
}
