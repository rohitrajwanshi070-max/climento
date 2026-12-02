import { describe, expect, it } from "vitest";
import { sortDisputesForAdmin } from "@/lib/dispute-queue";

describe("sortDisputesForAdmin", () => {
  const item = (id: string, attention: "ON_TRACK" | "OVERDUE" | "URGENT" | "RESOLVED", createdAt: string) => ({
    id, attention, createdAt: new Date(createdAt),
  });

  it("prioritizes urgent, overdue, active and resolved disputes in that order", () => {
    const input = [
      item("resolved", "RESOLVED", "2026-11-01T00:00:00Z"),
      item("normal", "ON_TRACK", "2026-12-02T00:00:00Z"),
      item("urgent", "URGENT", "2026-11-28T00:00:00Z"),
      item("overdue", "OVERDUE", "2026-12-01T00:00:00Z"),
    ];
    expect(sortDisputesForAdmin(input).map((entry) => entry.id))
      .toEqual(["urgent", "overdue", "normal", "resolved"]);
    expect(input[0]?.id).toBe("resolved");
  });

  it("shows the oldest dispute first inside the same priority band", () => {
    const input = [
      item("newer", "OVERDUE", "2026-12-01T00:00:00Z"),
      item("older", "OVERDUE", "2026-11-30T00:00:00Z"),
    ];
    expect(sortDisputesForAdmin(input).map((entry) => entry.id)).toEqual(["older", "newer"]);
  });
});
