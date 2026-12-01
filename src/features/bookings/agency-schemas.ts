import { z } from "zod";

export const agencyBookingDecisionSchema = z.object({
  bookingId: z.string().trim().min(1).max(64),
  decision: z.enum(["ACCEPT", "REJECT"]),
});
export const agencyBookingAssignmentSchema = z.object({
  bookingId: z.string().trim().min(1).max(64),
  memberId: z.string().trim().min(1).max(64),
});
export const agencyAvailabilitySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  startTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/),
  status: z.enum(["AVAILABLE", "BLOCKED"]),
  note: z.string().trim().max(240).optional().default(""),
}).refine((v) => { const [year, month, day] = v.date.split("-").map(Number); if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false; const date = new Date(Date.UTC(year, month - 1, day)); return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day; }, { message: "Choose a real calendar date", path: ["date"] }).refine((v) => v.endTime > v.startTime, { message: "End time must be later than start time", path: ["endTime"] });
export const agencyAvailabilityIdSchema = z.string().trim().min(1).max(64);
export type AgencyBookingDecisionInput = z.infer<typeof agencyBookingDecisionSchema>;
