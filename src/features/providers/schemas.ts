import { z } from "zod";
import { indianMobileSchema } from "@/lib/validations/common";

const optionalText = (max: number) => z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.string().trim().max(max).nullable().optional(),
);

const optionalUrl = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.string().trim().url("Enter a valid website URL").max(300).nullable().optional(),
);

const optionalPhone = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  indianMobileSchema.nullable().optional(),
);

export const providerProfileSchema = z.object({
  displayName: z.string().trim().min(2, "Enter at least 2 characters").max(80, "Use at most 80 characters"),
  headline: optionalText(120),
  bio: optionalText(2000),
  experienceYears: z.coerce.number().int().min(0, "Experience cannot be negative").max(60, "Enter a realistic number of years"),
  websiteUrl: optionalUrl,
  contactPhone: optionalPhone,
});

export type ProviderProfileInput = z.infer<typeof providerProfileSchema>;
