import { z } from "zod";

export const agencyBookingDecisionSchema = z.object({
  bookingId: z.string().trim().min(1).max(64),
  decision: z.enum(["ACCEPT", "REJECT"]),
});
export const agencyBookingAssignmentSchema = z.object({
  bookingId: z.string().trim().min(1).max(64),
  memberId: z.string().trim().min(1).max(64),
});
export const agencyAvailabilityIdSchema = z.string().trim().min(1).max(64);
export const agencyBookingProgressSchema = z.object({
  bookingId: z.string().trim().min(1).max(64),
  action: z.enum(["START", "COMPLETE"]),
});
export const agencyAvailabilitySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  status: z.enum(["AVAILABLE", "BLOCKED"]),
  memberId: z.string().trim().max(64).optional().default(""),
  note: z.string().trim().max(240).optional().default(""),
}).refine((v) => {
  const date = new Date(v.date + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === v.date;
}, { message: "Choose a real calendar date", path: ["date"] }).refine((v) => v.endTime > v.startTime, { message: "End time must be later than start time", path: ["endTime"] });
export type AgencyBookingDecisionInput = z.infer<typeof agencyBookingDecisionSchema>;
