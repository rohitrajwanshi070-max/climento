import { z } from "zod";

export const phoneVerificationCodeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code sent to your phone."),
});
