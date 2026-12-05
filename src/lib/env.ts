import { z } from "zod";

const optionalString = z.string().trim().min(1).optional();

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required").startsWith("postgres"),
  SESSION_SECRET: optionalString,
  ABLY_API_KEY: optionalString,
  SMTP_HOST: optionalString,
  SMTP_PORT: z.coerce.number().int().positive().optional(),
  SMTP_USER: optionalString,
  SMTP_PASSWORD: optionalString,
  EMAIL_FROM: optionalString,
  RESEND_API_KEY: optionalString,
  TWILIO_ACCOUNT_SID: optionalString,
  TWILIO_AUTH_TOKEN: optionalString,
  TWILIO_FROM_NUMBER: optionalString,
  WHATSAPP_ACCESS_TOKEN: optionalString,
  WHATSAPP_PHONE_NUMBER_ID: optionalString,
  WHATSAPP_TEMPLATE_NAME: optionalString,
  WHATSAPP_TEMPLATE_LANGUAGE: optionalString,
  UPSTASH_REDIS_REST_URL: z.preprocess((value) => value === "" ? undefined : value, z.string().url().optional()),
  UPSTASH_REDIS_REST_TOKEN: z.preprocess((value) => value === "" ? undefined : value, optionalString),
  PAYMENT_GATEWAY: z.enum(["razorpay", "cashfree", "stripe"]).default("razorpay"),
  RAZORPAY_KEY_ID: optionalString,
  RAZORPAY_KEY_SECRET: optionalString,
  RAZORPAY_WEBHOOK_SECRET: optionalString,
  RAZORPAYX_ACCOUNT_NUMBER: optionalString,
  CASHFREE_APP_ID: optionalString,
  CASHFREE_SECRET_KEY: optionalString,
  CASHFREE_WEBHOOK_SECRET: optionalString,
  STORAGE_PROVIDER: z.enum(["cloudinary", "s3"]).default("cloudinary"),
  CLOUDINARY_CLOUD_NAME: optionalString,
  CLOUDINARY_API_KEY: optionalString,
  CLOUDINARY_API_SECRET: optionalString,
  MALWARE_SCANNER_URL: z.preprocess((value) => value === "" ? undefined : value, z.string().url().optional()),
  MALWARE_SCANNER_TOKEN: optionalString,
  IDENTITY_DOCUMENT_RETENTION_DAYS: z.preprocess((value) => value === "" ? undefined : value, z.coerce.number().int().min(30).max(3650).optional()),
  S3_ENDPOINT: optionalString,
  S3_REGION: optionalString,
  S3_BUCKET: optionalString,
  S3_ACCESS_KEY_ID: optionalString,
  S3_SECRET_ACCESS_KEY: optionalString,
});

export type Env = z.infer<typeof envSchema>;
let cached: Env | undefined;

export function getEnv(): Env {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => "  - " + i.path.join(".") + ": " + i.message).join("\n");
    throw new Error("Invalid environment configuration:\n" + problems + "\nSee .env.example.");
  }
  cached = parsed.data;
  return cached;
}

export function requireEnv<K extends keyof Env>(key: K): NonNullable<Env[K]> {
  const value = getEnv()[key];
  if (value === undefined || value === null || value === "") throw new Error("Missing required environment variable " + String(key) + ". See .env.example.");
  return value as NonNullable<Env[K]>;
}

export function appUrl(): string { return getEnv().NEXT_PUBLIC_APP_URL.replace(/\/$/, ""); }
