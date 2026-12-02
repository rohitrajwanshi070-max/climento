import { z } from "zod";

export const createCategorySchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters.").max(60),
  group: z.enum(["PHOTOGRAPHY", "VIDEOGRAPHY", "ADDITIONAL"]),
  description: z.string().trim().max(300).optional().or(z.literal("")),
});

export const updateCategoryFlagsSchema = z.object({
  categoryId: z.string().trim().min(1).max(64),
  field: z.enum(["isActive", "isFeatured"]),
  value: z.enum(["true", "false"]),
});
