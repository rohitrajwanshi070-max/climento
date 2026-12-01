import { z } from "zod";

export const openDisputeSchema = z.object({
  bookingId: z.string().trim().min(1).max(64),
  reason: z.enum(["DELIVERY_DELAY", "MISSING_DELIVERABLES", "QUALITY_ISSUE", "SERVICE_NOT_PROVIDED", "BOOKING_OR_PAYMENT", "OTHER"]),
  description: z.string().trim().min(20, "Please explain the issue in at least 20 characters.").max(4000),
});

export const updateDisputeSchema = z.object({
  disputeId: z.string().trim().min(1).max(64),
  status: z.enum(["UNDER_REVIEW", "RESOLVED_FOR_CUSTOMER", "RESOLVED_FOR_PROVIDER", "CLOSED"]),
  resolution: z.string().trim().max(3000).optional().default(""),
});

export type OpenDisputeInput = z.infer<typeof openDisputeSchema>;
export type UpdateDisputeInput = z.infer<typeof updateDisputeSchema>;
