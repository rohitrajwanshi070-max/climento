import { z } from "zod";
import { normalizeIndianMobile } from "@/utils/phone";

export const emailSchema = z.string().trim().toLowerCase().email("Enter a valid email address").max(254);

export const indianMobileSchema = z.string().transform((value, ctx) => {
  const normalized = normalizeIndianMobile(value);
  if (!normalized) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Enter a valid 10-digit Indian mobile number" });
    return z.NEVER;
  }
  return normalized;
});

export const pinCodeSchema = z
  .string()
  .trim()
  .regex(/^[1-9]\d{5}$/, "Enter a valid 6-digit PIN code");

export const passwordSchema = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(128, "Use at most 128 characters")
  .refine((value) => /[A-Za-z]/.test(value) && /\d/.test(value), "Include at least one letter and one number");

/** Rupee amount as a string with at most two decimals, e.g. "25000" or "25000.50". Never a float. */
export const rupeesSchema = z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/, "Enter a valid amount");

export const idSchema = z.string().trim().min(1).max(64);

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
});

export type Pagination = z.infer<typeof paginationSchema>;
