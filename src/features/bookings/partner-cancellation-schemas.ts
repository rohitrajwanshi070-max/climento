import { z } from "zod";

export const partnerBookingCancellationSchema = z.object({
  bookingId: z.string().trim().min(1).max(64),
  reason: z.string().trim().min(10, "Please provide at least 10 characters explaining the cancellation.").max(500),
});
export type PartnerBookingCancellationInput = z.infer<typeof partnerBookingCancellationSchema>;
