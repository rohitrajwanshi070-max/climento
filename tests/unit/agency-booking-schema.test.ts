import { describe, expect, it } from "vitest";
import { agencyAvailabilitySchema, agencyBookingAssignmentSchema, agencyBookingDecisionSchema } from "@/features/bookings/agency-schemas";

describe("agency booking validation", () => {
  it("accepts booking decisions and member assignments", () => {
    expect(agencyBookingDecisionSchema.safeParse({ bookingId: "booking_123", decision: "ACCEPT" }).success).toBe(true);
    expect(agencyBookingAssignmentSchema.safeParse({ bookingId: "booking_123", memberId: "member_123" }).success).toBe(true);
  });

  it("rejects invalid decisions and missing assignment targets", () => {
    expect(agencyBookingDecisionSchema.safeParse({ bookingId: "booking_123", decision: "OWNER" }).success).toBe(false);
    expect(agencyBookingAssignmentSchema.safeParse({ bookingId: "booking_123", memberId: "" }).success).toBe(false);
  });

  it("accepts valid future-style calendar input and rejects invalid dates or time ranges", () => {
    const base = { date: "2027-02-18", startTime: "09:00", endTime: "17:00", status: "AVAILABLE" };
    expect(agencyAvailabilitySchema.safeParse(base).success).toBe(true);
    expect(agencyAvailabilitySchema.safeParse({ ...base, date: "2027-02-30" }).success).toBe(false);
    expect(agencyAvailabilitySchema.safeParse({ ...base, endTime: "08:00" }).success).toBe(false);
  });
});
