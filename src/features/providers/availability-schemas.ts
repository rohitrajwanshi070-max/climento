import { z } from "zod";

export const availabilitySlotSchema = z.object({
  date: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/, "Choose a valid date"),
  startTime: z.string().regex(/^(?:[01]\\d|2[0-3]):[0-5]\\d$/, "Choose a valid start time"),
  endTime: z.string().regex(/^(?:[01]\\d|2[0-3]):[0-5]\\d$/, "Choose a valid end time"),
  status: z.enum(["AVAILABLE", "BLOCKED"]),
  note: z.string().trim().max(240).optional().default(""),
}).refine((value) => {
  const parts = value.date.split("-");
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);

  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }

  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
}, { message: "Choose a real calendar date", path: ["date"] }).refine((value) => value.endTime > value.startTime, {
  message: "End time must be later than start time",
  path: ["endTime"],
});

export const availabilityIdSchema = z.string().trim().min(1).max(64);
