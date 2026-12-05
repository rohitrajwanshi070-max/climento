import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { getEnv, requireEnv } from "@/lib/env";
import { signCloudinaryParams } from "@/lib/cloudinary-signature";
import { getBookingRealtimeChannel } from "@/features/messaging/service";
import { getBookingChatAttachmentRule } from "@/lib/booking-chat-attachment-policy";
import { isSameOriginRequest } from "@/lib/security/origin";
import { readJsonBody } from "@/lib/security/request-body";
export const runtime = "nodejs";
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  try {
    const session = await assertSession(["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER"]);
    if (!session.user.emailVerified) return NextResponse.json({ error: "Verify your email before uploading files." }, { status: 403 });
    await enforceSharedRateLimit("message", session.user.id);
    const body = await readJsonBody(request, 2048) as { bookingId?: unknown; mimeType?: unknown; sizeBytes?: unknown; fileName?: unknown } | null;
    if (!body || typeof body.bookingId !== "string" || body.bookingId.length > 64 || typeof body.mimeType !== "string" || typeof body.sizeBytes !== "number" || !Number.isSafeInteger(body.sizeBytes) || typeof body.fileName !== "string" || body.fileName.length > 160) return NextResponse.json({ error: "Invalid attachment request." }, { status: 400 });
    if (!await getBookingRealtimeChannel(session.user.id, body.bookingId)) return NextResponse.json({ error: "Booking conversation not found." }, { status: 404 });
    const rule = getBookingChatAttachmentRule(body.mimeType, body.sizeBytes);
    if (!rule) return NextResponse.json({ error: "Only JPG, PNG, WEBP and PDF files up to 10 MB are allowed." }, { status: 400 });
    if (getEnv().STORAGE_PROVIDER !== "cloudinary") return NextResponse.json({ error: "Private file storage is not configured." }, { status: 503 });
    const cloudName = requireEnv("CLOUDINARY_CLOUD_NAME"), apiKey = requireEnv("CLOUDINARY_API_KEY"), apiSecret = requireEnv("CLOUDINARY_API_SECRET");
    const timestamp = Math.floor(Date.now() / 1000), folder = `climento/bookings/${body.bookingId}/chat`, publicId = randomUUID();
    const params = { allowed_formats: rule.formats, folder, overwrite: "false", public_id: publicId, timestamp };
    const signature = signCloudinaryParams(params, apiSecret);
    return NextResponse.json({ uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/${rule.resourceType}/authenticated`, cloudName, apiKey, timestamp, folder, publicId, allowedFormats: rule.formats, overwrite: false, signature, resourceType: rule.resourceType }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const limited = error instanceof RateLimitedError;
    const missing = error instanceof Error && error.message.includes("Missing required environment");
    return NextResponse.json({ error: limited ? "Too many uploads. Please wait." : missing ? "Private storage is not configured." : "Please sign in and try again." }, { status: limited ? 429 : missing ? 503 : 401, headers: { "Cache-Control": "no-store" } });
  }
}
