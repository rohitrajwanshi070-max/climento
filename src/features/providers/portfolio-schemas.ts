import { z } from "zod";

export const portfolioSchema = z.object({
  title: z.string().trim().min(3, "Enter at least 3 characters").max(100, "Use at most 100 characters"),
  description: z.preprocess((v) => typeof v === "string" && !v.trim() ? null : v, z.string().trim().max(2000).nullable().optional()),
  eventDate: z.preprocess((v) => typeof v === "string" && !v.trim() ? null : v, z.string().date("Enter a valid event date").nullable().optional()),
});

export const portfolioIdSchema = z.string().trim().min(1).max(64);
