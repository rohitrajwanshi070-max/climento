import { describe, expect, it } from "vitest";
import { availabilitySlotSchema } from "@/features/providers/availability-schemas";

describe("professional availability validation", () => {
  const validSlot = {
    date: "2027-05-20",
    startTime: "09:00",
    endTime: "17:00",
    status: "AVAILABLE",
    note: "Wedding event availability",
  };

  it("accepts a valid future calendar entry shape", () => {
    expect(availabilitySlotSchema.safeParse(validSlot).success).toBe(true);
  });

  it("rejects invalid dates, malformed times and end times before start times", () => {
    expect(availabilitySlotSchema.safeParse({ ...validSlot, date: "2027-02-30" }).success).toBe(false);
    expect(availabilitySlotSchema.safeParse({ ...validSlot, startTime: "9 AM" }).success).toBe(false);
    expect(availabilitySlotSchema.safeParse({ ...validSlot, endTime: "08:59" }).success).toBe(false);
  });

  it("only allows available or blocked entries, never client-created booked entries", () => {
    expect(availabilitySlotSchema.safeParse({ ...validSlot, status: "BOOKED" }).success).toBe(false);
  });

  it("limits optional notes", () => {
    expect(availabilitySlotSchema.safeParse({ ...validSlot, note: "x".repeat(241) }).success).toBe(false);
  });
});
