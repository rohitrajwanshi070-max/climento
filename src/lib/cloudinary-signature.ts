import { createHash } from "node:crypto";

/** Cloudinary signs alphabetically sorted parameters followed by the API secret. */
export function signCloudinaryParams(params: Record<string, string | number>, apiSecret: string): string {
  const canonical = Object.entries(params).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => `${key}=${String(value)}`).join("&");
  return createHash("sha1").update(canonical + apiSecret).digest("hex");
}
