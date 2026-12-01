import { z } from "zod";

export const sendBookingMessageSchema = z.object({
  bookingId: z.string().trim().min(1).max(64),
  body: z.string().trim().min(1, "Write a message before sending.").max(4000, "Messages must be 4,000 characters or fewer."),
});

export const loadOlderMessagesSchema = z.object({
  bookingId: z.string().trim().min(1).max(64),
  beforeMessageId: z.string().trim().min(1).max(64),
});

export type SendBookingMessageInput = z.infer<typeof sendBookingMessageSchema>;
