import { describe, expect, it } from "vitest";
import { openDisputeSchema, updateDisputeSchema } from "@/features/disputes/schemas";

describe("booking dispute schemas", () => {
  it("accepts a supported dispute reason and a useful description", () => {
    expect(openDisputeSchema.safeParse({
      bookingId: "booking_123",
      reason: "QUALITY_ISSUE",
      description: "The delivered wedding video is missing the agreed ceremony highlights.",
    }).success).toBe(true);
  });

  it("rejects a short description and unsupported reason", () => {
    expect(openDisputeSchema.safeParse({
      bookingId: "booking_123",
      reason: "NOT_A_REASON",
      description: "Too short",
    }).success).toBe(false);
  });

  it("requires a useful admin resolution note before a resolved decision", () => {
    expect(updateDisputeSchema.safeParse({
      disputeId: "dispute_123",
      status: "RESOLVED_FOR_CUSTOMER",
      resolution: "ok",
    }).success).toBe(false);
    expect(updateDisputeSchema.safeParse({
      disputeId: "dispute_123",
      status: "RESOLVED_FOR_CUSTOMER",
      resolution: "The booking evidence was reviewed and the decision is recorded.",
    }).success).toBe(true);
  });

  it("rejects invalid dispute statuses", () => {
    expect(updateDisputeSchema.safeParse({
      disputeId: "dispute_123",
      status: "PENDING",
    }).success).toBe(false);
  });
});
