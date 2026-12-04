import { z } from "zod";

const optionalText = (max: number) => z.preprocess(
  (value) => typeof value === "string" && !value.trim() ? undefined : value,
  z.string().trim().max(max).optional(),
);

export const bookingRequestSchema = z.object({
  serviceId: z.string().trim().min(1).max(64),
  packageId: z.string().trim().min(1).max(64),
  availabilitySlotId: z.string().trim().min(1).max(64),
  eventName: z.string().trim().min(3, "Tell the professional what the event is").max(120),
  eventNotes: optionalText(2000),
  guestCount: z.preprocess(
    (value) => typeof value === "string" && !value.trim() ? undefined : value,
    z.coerce.number().int().min(1).max(100000).optional(),
  ),
  venueName: optionalText(120),
  venueAddress: optionalText(500),
  promotionCode: z.preprocess((value) => typeof value === "string" && !value.trim() ? undefined : value, z.string().trim().toUpperCase().max(32).regex(/^[A-Z0-9_-]*$/, "Enter a valid promotion code.").optional()),
});

export type BookingRequestInput = z.infer<typeof bookingRequestSchema>;
