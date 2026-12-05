import { URL } from "node:url";

const failures = [];
const warnings = [];
const required = (name) => {
  const value = process.env[name]?.trim();
  if (!value) failures.push(name + " is missing");
  return value;
};
const optionalGroup = (label, names) => {
  const present = names.filter((name) => Boolean(process.env[name]?.trim()));
  if (present.length && present.length !== names.length) {
    failures.push(label + " is partially configured; provide all of: " + names.join(", "));
  }
};

const appUrl = required("NEXT_PUBLIC_APP_URL");
const databaseUrl = required("DATABASE_URL");
const sessionSecret = required("SESSION_SECRET");
const cronSecret = required("CRON_SECRET");
const redisUrl = required("UPSTASH_REDIS_REST_URL");
const redisToken = required("UPSTASH_REDIS_REST_TOKEN");
required("RESEND_API_KEY");
const emailFrom = required("EMAIL_FROM");
const storageProvider = process.env.STORAGE_PROVIDER || "cloudinary";
const paymentGateway = process.env.PAYMENT_GATEWAY || "razorpay";

if (appUrl) {
  try {
    const parsed = new URL(appUrl);
    if (parsed.protocol !== "https:") failures.push("NEXT_PUBLIC_APP_URL must use HTTPS in production");
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") failures.push("NEXT_PUBLIC_APP_URL cannot point to localhost in production");
  } catch {
    failures.push("NEXT_PUBLIC_APP_URL must be a valid URL");
  }
}
if (databaseUrl && !/^postgres(ql)?:\/\//i.test(databaseUrl)) failures.push("DATABASE_URL must use PostgreSQL");
for (const [name, value] of [["SESSION_SECRET", sessionSecret], ["CRON_SECRET", cronSecret]]) {
  if (value && value.length < 32) failures.push(name + " must contain at least 32 characters");
}
if (redisUrl) {
  try { new URL(redisUrl); } catch { failures.push("UPSTASH_REDIS_REST_URL must be a valid URL"); }
}
if (redisToken && redisToken.length < 16) failures.push("UPSTASH_REDIS_REST_TOKEN appears too short");
if (emailFrom && !emailFrom.includes("@")) failures.push("EMAIL_FROM must contain a valid sender email address");

if (paymentGateway === "razorpay") {
  for (const name of ["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET"]) required(name);
} else if (paymentGateway === "cashfree") {
  for (const name of ["CASHFREE_APP_ID", "CASHFREE_SECRET_KEY", "CASHFREE_WEBHOOK_SECRET"]) required(name);
} else {
  failures.push("Unsupported production PAYMENT_GATEWAY: " + paymentGateway);
}

if (storageProvider === "cloudinary") {
  for (const name of ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]) required(name);
} else if (storageProvider === "s3") {
  for (const name of ["S3_REGION", "S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"]) required(name);
} else {
  failures.push("Unsupported STORAGE_PROVIDER: " + storageProvider);
}

optionalGroup("Identity malware scanner", ["MALWARE_SCANNER_URL", "MALWARE_SCANNER_TOKEN"]);
const malwareScannerUrl = process.env.MALWARE_SCANNER_URL?.trim();
if (malwareScannerUrl) {
  try { if (new URL(malwareScannerUrl).protocol !== "https:") failures.push("MALWARE_SCANNER_URL must use HTTPS in production"); }
  catch { failures.push("MALWARE_SCANNER_URL must be a valid URL"); }
}
const identityRetentionDays = process.env.IDENTITY_DOCUMENT_RETENTION_DAYS?.trim();
if (!identityRetentionDays || !/^\\d+$/.test(identityRetentionDays) || Number(identityRetentionDays) < 30 || Number(identityRetentionDays) > 3650) {
  failures.push("IDENTITY_DOCUMENT_RETENTION_DAYS must be configured between 30 and 3650 after legal retention review");
}

optionalGroup("Twilio SMS", ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_FROM_NUMBER"]);
optionalGroup("WhatsApp Cloud API", ["WHATSAPP_ACCESS_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_TEMPLATE_NAME"]);
if (!process.env.RAZORPAYX_ACCOUNT_NUMBER?.trim()) {
  warnings.push("RazorpayX payout account is not configured; keep partner payouts disabled.");
}
if (!process.env.ABLY_API_KEY?.trim()) {
  warnings.push("ABLY_API_KEY is not configured; realtime chat transport is unavailable.");
}

if (failures.length) {
  console.error("CLIMENTO production environment check: FAILED");
  for (const issue of failures) console.error(" - " + issue);
  console.error("No secret values were printed. Configure values in the hosting provider, never in source control.");
  process.exit(1);
}

console.log("CLIMENTO production environment check: PASSED");
console.log("Required configuration is present and structurally valid. This does not verify provider account status, DNS, webhooks, settlement, KYC, DLT, backup restoration or legal approval.");
for (const warning of warnings) console.warn("WARNING: " + warning);
