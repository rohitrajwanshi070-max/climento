import { z } from "zod";

const optionalLongText = z.preprocess(
  (value) => typeof value === "string" && !value.trim() ? null : value,
  z.string().trim().max(4000).nullable().optional(),
);

const moneyInput = z.string().trim().regex(/^\d{1,10}(?:\.\d{1,2})?$/, "Enter a valid amount in rupees").refine((value) => Number(value) > 0, "Price must be greater than zero");

export const providerServiceSchema = z.object({
  categoryId: z.string().trim().min(1, "Choose a service category").max(64),
  title: z.string().trim().min(3, "Enter at least 3 characters").max(100),
  summary: z.string().trim().min(10, "Add a short summary of at least 10 characters").max(240),
  description: optionalLongText,
  tags: z.string().trim().max(300).optional().default(""),
});

export const providerServiceIdSchema = z.string().trim().min(1).max(64);
export const packageIdSchema = z.string().trim().min(1).max(64);

export const providerPackageSchema = z.object({
  serviceId: providerServiceIdSchema,
  tier: z.enum(["BASIC", "STANDARD", "PREMIUM", "CUSTOM"]),
  name: z.string().trim().min(2, "Enter a package name").max(80),
  description: z.preprocess((value) => typeof value === "string" && !value.trim() ? null : value, z.string().trim().max(1500).nullable().optional()),
  price: moneyInput,
  durationHours: z.preprocess((value) => typeof value === "string" && !value.trim() ? null : value, z.coerce.number().positive().max(1000).nullable().optional()),
  deliveryDays: z.preprocess((value) => typeof value === "string" && !value.trim() ? null : value, z.coerce.number().int().min(1).max(365).nullable().optional()),
  photographers: z.coerce.number().int().min(0).max(50).default(0),
  videographers: z.coerce.number().int().min(0).max(50).default(0),
  editedPhotos: z.preprocess((value) => typeof value === "string" && !value.trim() ? null : value, z.coerce.number().int().min(0).max(100000).nullable().optional()),
  videosDelivered: z.preprocess((value) => typeof value === "string" && !value.trim() ? null : value, z.coerce.number().int().min(0).max(10000).nullable().optional()),
  albums: z.coerce.number().int().min(0).max(100).default(0),
  inclusions: z.string().trim().max(2000).optional().default(""),
});

export const packageAddOnSchema = z.object({
  packageId: packageIdSchema,
  name: z.string().trim().min(2, "Enter an add-on name").max(80),
  description: z.preprocess((value) => typeof value === "string" && !value.trim() ? null : value, z.string().trim().max(500).nullable().optional()),
  price: moneyInput,
});

export const packageAddOnIdSchema = z.string().trim().min(1).max(64);
