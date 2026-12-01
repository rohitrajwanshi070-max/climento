import { z } from "zod";

export const customerBookingCancellationSchema = z.object({
  bookingId: z.string().trim().min(1).max(64),
  reason: z.string().trim().min(10, "Please provide at least 10 characters explaining the cancellation").max(500, "Keep the reason within 500 characters"),
});

export type CustomerBookingCancellationInput = z.infer<typeof customerBookingCancellationSchema>;
