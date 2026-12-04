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
const optionalEmail = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? null : value),
  z.string().trim().email("Enter a valid email address").max(254).nullable().optional(),
);

export const agencyProfileSchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters").max(100),
  tagline: optionalText(140),
  description: optionalText(3000),
  websiteUrl: optionalUrl,
  contactEmail: optionalEmail,
  contactPhone: optionalPhone,
  addressLine: optionalText(240),
});
export type AgencyProfileInput = z.infer<typeof agencyProfileSchema>;
