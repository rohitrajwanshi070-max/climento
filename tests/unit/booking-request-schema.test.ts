import { describe, expect, it } from "vitest";
import { bookingRequestSchema } from "@/features/bookings/schemas";

const validRequest = {
  serviceId: "service_123",
  packageId: "package_123",
  availabilitySlotId: "slot_123",
  eventName: "Wedding photography",
  eventNotes: "Outdoor ceremony",
  guestCount: "250",
  venueName: "Grand Palace",
  venueAddress: "Main Road, Patna",
};

describe("bookingRequestSchema", () => {
  it("accepts a valid customer booking request", () => {
    expect(bookingRequestSchema.safeParse(validRequest).success).toBe(true);
  });

  it("allows optional details to be empty", () => {
    const result = bookingRequestSchema.safeParse({
      serviceId: "service_123",
      packageId: "package_123",
      availabilitySlotId: "slot_123",
      eventName: "Wedding event",
      guestCount: "",
      venueName: "",
      venueAddress: "",
      eventNotes: "",
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.guestCount).toBeUndefined();
  });

  it("rejects missing package, slot and short event names", () => {
    expect(bookingRequestSchema.safeParse({ ...validRequest, packageId: "", availabilitySlotId: "", eventName: "Hi" }).success).toBe(false);
  });

  it("rejects invalid guest counts and oversized notes", () => {
    expect(bookingRequestSchema.safeParse({ ...validRequest, guestCount: "0" }).success).toBe(false);
    expect(bookingRequestSchema.safeParse({ ...validRequest, eventNotes: "x".repeat(2001) }).success).toBe(false);
  });
});
