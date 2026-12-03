import { describe, expect, it } from "vitest";
import { disputeMessageSchema, openDisputeSchema, updateDisputeSchema } from "@/features/disputes/schemas";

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

  it("requires a reason before an administrator closes a dispute without a merits decision", () => {
    expect(updateDisputeSchema.safeParse({
      disputeId: "dispute_123",
      status: "CLOSED",
      resolution: "closed",
    }).success).toBe(false);
    expect(updateDisputeSchema.safeParse({
      disputeId: "dispute_123",
      status: "CLOSED",
      resolution: "The parties withdrew the dispute after the final review.",
    }).success).toBe(true);
  });

  it("rejects invalid dispute statuses", () => {
    expect(updateDisputeSchema.safeParse({
      disputeId: "dispute_123",
      status: "PENDING",
    }).success).toBe(false);
  });
});


describe("dispute response schema", () => {
  it("accepts a substantive party response and optional evidence notes", () => {
    expect(disputeMessageSchema.safeParse({
      disputeId: "dispute_123",
      body: "The edited video was delivered three weeks after the agreed date.",
      evidenceNotes: "The delivery date was confirmed in the booking conversation.",
    }).success).toBe(true);
  });

  it("rejects short responses and oversized evidence notes", () => {
    expect(disputeMessageSchema.safeParse({
      disputeId: "dispute_123",
      body: "Too short",
    }).success).toBe(false);
    expect(disputeMessageSchema.safeParse({
      disputeId: "dispute_123",
      body: "This is a sufficiently detailed response for the dispute review.",
      evidenceNotes: "x".repeat(4001),
    }).success).toBe(false);
  });
});
