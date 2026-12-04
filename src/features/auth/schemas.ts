import { z } from "zod";
import { PROVIDER_TYPE_LABELS, type ProviderTypeKey } from "@/constants/providers";
import { emailSchema, indianMobileSchema, passwordSchema } from "@/lib/validations/common";

const nameSchema = z.string().trim().min(2, "Enter your full name").max(80, "Use at most 80 characters");
const businessNameSchema = z.string().trim().min(2, "Enter at least 2 characters").max(80, "Use at most 80 characters");
const optionalPhone = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  indianMobileSchema.optional(),
);
const acceptTerms = z.literal("on", { errorMap: () => ({ message: "Please accept the terms to continue" }) });
const repeatPassword = z.string().min(1, "Repeat your password");
const providerTypes = Object.keys(PROVIDER_TYPE_LABELS) as [ProviderTypeKey, ...ProviderTypeKey[]];

interface PasswordPair {
  password: string;
  confirmPassword: string;
}
const passwordsMatch = (value: PasswordPair) => value.password === value.confirmPassword;
const mismatch = { path: ["confirmPassword"], message: "Passwords do not match" };

const tokenSchema = z.string().min(20, "This link is not valid").max(200, "This link is not valid");

export const customerRegisterSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    phone: optionalPhone,
    password: passwordSchema,
    confirmPassword: repeatPassword,
    acceptTerms,
  })
  .refine(passwordsMatch, mismatch);

export const providerRegisterSchema = z
  .object({
    name: nameSchema,
    displayName: businessNameSchema,
    type: z.enum(providerTypes, { errorMap: () => ({ message: "Choose what you do" }) }),
    email: emailSchema,
    phone: indianMobileSchema,
    password: passwordSchema,
    confirmPassword: repeatPassword,
    acceptTerms,
  })
  .refine(passwordsMatch, mismatch);

export const agencyMemberRegisterSchema = z
  .object({
    name: nameSchema,
    email: emailSchema,
    phone: optionalPhone,
    password: passwordSchema,
    confirmPassword: repeatPassword,
    acceptTerms,
  })
  .refine(passwordsMatch, mismatch);

export const agencyRegisterSchema = z
  .object({
    name: nameSchema,
    agencyName: businessNameSchema,
    email: emailSchema,
    phone: indianMobileSchema,
    password: passwordSchema,
    confirmPassword: repeatPassword,
    acceptTerms,
  })
  .refine(passwordsMatch, mismatch);

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password").max(128, "Password is too long"),
  next: z.string().max(300).optional(),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({ token: tokenSchema, password: passwordSchema, confirmPassword: repeatPassword })
  .refine(passwordsMatch, mismatch);

export const verifyEmailSchema = z.object({ token: tokenSchema });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password").max(128, "Password is too long"),
    password: passwordSchema,
    confirmPassword: repeatPassword,
  })
  .refine(passwordsMatch, mismatch)
  .refine((value) => value.password !== value.currentPassword, {
    path: ["password"],
    message: "Choose a password that is different from the current one",
  });

export const profileSchema = z.object({ name: nameSchema, phone: optionalPhone });

export type CustomerRegisterInput = z.infer<typeof customerRegisterSchema>;
export type ProviderRegisterInput = z.infer<typeof providerRegisterSchema>;
export type AgencyRegisterInput = z.infer<typeof agencyRegisterSchema>;
