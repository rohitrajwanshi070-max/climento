import { z } from "zod";

export const createSupportTicketSchema = z.object({
  subject: z.string().trim().min(5, "Enter a subject with at least 5 characters.").max(120),
  message: z.string().trim().min(10, "Please describe the issue in at least 10 characters.").max(4000),
  bookingId: z.string().trim().max(64).optional().default(""),
  requestType: z.enum(["PAID_CANCELLATION"]).optional(),
});

export const supportMessageSchema = z.object({
  ticketId: z.string().trim().min(1).max(64),
  message: z.string().trim().min(2, "Write a message before sending.").max(4000),
  internalNote: z.enum(["true"]).optional(),
});

export const supportStatusSchema = z.object({
  ticketId: z.string().trim().min(1).max(64),
  status: z.enum(["OPEN", "IN_PROGRESS", "WAITING_ON_CUSTOMER", "RESOLVED", "CLOSED"]),
});

export type CreateSupportTicketInput = z.infer<typeof createSupportTicketSchema>;
export type SupportMessageInput = z.infer<typeof supportMessageSchema>;

export const supportPrioritySchema = z.object({ ticketId: z.string().trim().min(1).max(64), priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]) });
