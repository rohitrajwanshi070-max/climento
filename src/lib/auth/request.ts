import "server-only";
import { headers } from "next/headers";

export interface RequestMeta {
  ip: string;
  userAgent: string | null;
}

/**
 * Client address and browser. The address comes from the proxy header, which is only trustworthy when the
 * app runs behind a proxy that overwrites it (Vercel and most hosts do).
 */
export async function getRequestMeta(): Promise<RequestMeta> {
  const requestHeaders = await headers();
  const forwarded = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ip = forwarded || requestHeaders.get("x-real-ip") || "unknown";
  return { ip, userAgent: requestHeaders.get("user-agent")?.slice(0, 300) ?? null };
}
