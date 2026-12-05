import { describe, expect, it } from "vitest";
import { getBookingChatParticipantIds } from "@/lib/booking-chat-access";

const booking = {
  status: "CONFIRMED",
  customer: { userId: "customer-1" },
  provider: { userId: "provider-1" },
  agency: { ownerId: "agency-owner-1" },
  assignedMember: { userId: "agency-member-1", status: "ACTIVE" },
};

describe("booking chat tenant authorization", () => {
  it("allows only the customer, provider, agency owner and active assigned member", () => {
    for (const userId of ["customer-1", "provider-1", "agency-owner-1", "agency-member-1"]) {
      expect(getBookingChatParticipantIds(booking, userId)).not.toBeNull();
    }
    expect(getBookingChatParticipantIds(booking, "other-customer")).toBeNull();
    expect(getBookingChatParticipantIds(booking, "other-provider")).toBeNull();
    expect(getBookingChatParticipantIds(booking, "unrelated-agency-member")).toBeNull();
  });
  it("does not grant agency-wide access to unassigned members", () => {
    const unassigned = { ...booking, assignedMember: { userId: "agency-member-1", status: "INVITED" } };
    expect(getBookingChatParticipantIds(unassigned, "agency-member-1")).toBeNull();
    expect(getBookingChatParticipantIds(unassigned, "agency-owner-1")).not.toBeNull();
  });
  it("denies rejected and missing bookings", () => {
    expect(getBookingChatParticipantIds({ ...booking, status: "REJECTED" }, "customer-1")).toBeNull();
    expect(getBookingChatParticipantIds(null, "customer-1")).toBeNull();
  });
});
