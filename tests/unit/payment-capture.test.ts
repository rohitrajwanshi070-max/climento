import { describe, expect, it } from "vitest";
import { decideCaptureReplay } from "@/lib/payment-capture";

describe("captured payment replay protection", () => {
  it("treats the same captured payment ID as an idempotent replay", () => {
    for (const status of ["CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED"]) {
      expect(decideCaptureReplay({ status, registeredPaymentId: "pay_same", incomingPaymentId: "pay_same" })).toBe("ALREADY_RECORDED");
    }
  });

  it("flags a different payment ID against an already captured order", () => {
    expect(decideCaptureReplay({ status: "CAPTURED", registeredPaymentId: "pay_first", incomingPaymentId: "pay_second" })).toBe("CONFLICT");
  });

  it("flags legacy captured records with no registered gateway payment ID", () => {
    expect(decideCaptureReplay({ status: "CAPTURED", registeredPaymentId: null, incomingPaymentId: "pay_new" })).toBe("CONFLICT");
  });

  it("allows a payment that has not yet been captured", () => {
    expect(decideCaptureReplay({ status: "AUTHORIZED", registeredPaymentId: null, incomingPaymentId: "pay_new" })).toBe("PROCESS");
  });
});
