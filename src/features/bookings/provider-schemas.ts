import { z } from "zod";

export const providerBookingDecisionSchema = z.object({
  bookingId: z.string().trim().min(1).max(64),
  decision: z.enum(["ACCEPT", "REJECT"]),
});

export type ProviderBookingDecisionInput = z.infer<typeof providerBookingDecisionSchema>;
