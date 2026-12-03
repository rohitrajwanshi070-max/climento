import { z } from "zod";

export const customerRescheduleRequestSchema = z.object({
  bookingId: z.string().trim().min(1).max(64),
  availabilitySlotId: z.string().trim().min(1).max(64),
  message: z.string().trim().max(500).optional().or(z.literal("")),
});

export const providerRescheduleDecisionSchema = z.object({
  requestId: z.string().trim().min(1).max(64),
  decision: z.enum(["APPROVE", "REJECT"]),
});

export type CustomerRescheduleRequestInput = z.infer<typeof customerRescheduleRequestSchema>;
export type ProviderRescheduleDecisionInput = z.infer<typeof providerRescheduleDecisionSchema>;
