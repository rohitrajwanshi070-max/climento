import { describe, expect, it } from "vitest";
import { getDisputeAttention } from "@/lib/dispute-attention";

const now = new Date("2026-12-02T12:00:00.000Z");

describe("getDisputeAttention", () => {
  it("keeps a new active dispute on track", () => {
    expect(getDisputeAttention({ status: "OPEN", createdAt: new Date("2026-12-02T01:00:00.000Z"), now }))
      .toEqual({ attention: "ON_TRACK", ageHours: 11 });
  });

  it("marks active disputes overdue after 24 hours", () => {
    expect(getDisputeAttention({ status: "UNDER_REVIEW", createdAt: new Date("2026-12-01T11:00:00.000Z"), now }))
      .toEqual({ attention: "OVERDUE", ageHours: 25 });
  });

  it("marks active disputes urgent after 72 hours", () => {
    expect(getDisputeAttention({ status: "OPEN", createdAt: new Date("2026-11-29T11:00:00.000Z"), now }))
      .toEqual({ attention: "URGENT", ageHours: 73 });
  });

  it("does not flag resolved disputes as overdue", () => {
    expect(getDisputeAttention({ status: "RESOLVED_FOR_CUSTOMER", createdAt: new Date("2026-11-20T00:00:00.000Z"), now }))
      .toEqual({ attention: "RESOLVED", ageHours: 300 });
  });

  it("does not produce negative ages for future timestamps", () => {
    expect(getDisputeAttention({ status: "OPEN", createdAt: new Date("2026-12-03T12:00:00.000Z"), now }))
      .toEqual({ attention: "ON_TRACK", ageHours: 0 });
  });
});
