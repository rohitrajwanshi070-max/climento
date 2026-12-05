import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { requireEnv } from "@/lib/env";
import { isSameOriginRequest } from "@/lib/security/origin";
import { readJsonBody } from "@/lib/security/request-body";
import { prisma } from "@/lib/prisma";
import { getBookingRealtimeChannel } from "@/features/messaging/service";
import { getBookingChatAttachmentRule, isValidBookingChatStorageKey, sanitizeBookingChatFileName } from "@/lib/booking-chat-attachment-policy";
export const runtime = "nodejs";
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  try {
    const session = await assertSession(["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER"]);
    if (!session.user.emailVerified) return NextResponse.json({ error: "Verify your email before uploading files." }, { status: 403 });
    await enforceSharedRateLimit("message", session.user.id);
    const body = await readJsonBody(request, 4096) as { bookingId?: unknown; publicId?: unknown; resourceType?: unknown; mimeType?: unknown; sizeBytes?: unknown; fileName?: unknown } | null;
    if (!body || typeof body.bookingId !== "string" || typeof body.publicId !== "string" || typeof body.resourceType !== "string" || typeof body.mimeType !== "string" || typeof body.sizeBytes !== "number" || typeof body.fileName !== "string") return NextResponse.json({ error: "Invalid upload confirmation." }, { status: 400 });
    if (!await getBookingRealtimeChannel(session.user.id, body.bookingId)) return NextResponse.json({ error: "Booking conversation not found." }, { status: 404 });
    const rule = getBookingChatAttachmentRule(body.mimeType, body.sizeBytes);
    if (!rule || rule.resourceType !== body.resourceType || !isValidBookingChatStorageKey(body.publicId, body.bookingId)) return NextResponse.json({ error: "Attachment ownership or type could not be verified." }, { status: 400 });
    const cloudName = requireEnv("CLOUDINARY_CLOUD_NAME"), apiKey = requireEnv("CLOUDINARY_API_KEY"), apiSecret = requireEnv("CLOUDINARY_API_SECRET");
    const url = `https://api.cloudinary.com/v1_1/${cloudName}/resources/${rule.resourceType}/authenticated/${body.publicId.split("/").map(encodeURIComponent).join("/")}`;
    const response = await fetch(url, { headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}` }, cache: "no-store", signal: AbortSignal.timeout(10000) });
    if (!response.ok) return NextResponse.json({ error: "Cloud storage could not verify the uploaded file." }, { status: 400 });
    const asset = await response.json() as { public_id?: string; resource_type?: string; type?: string; format?: string; bytes?: number; folder?: string };
    const format = (asset.format ?? "").toLowerCase();
    if (asset.public_id !== body.publicId || asset.resource_type !== rule.resourceType || asset.type !== "authenticated" || !rule.formats.split(",").includes(format) || !Number.isSafeInteger(asset.bytes) || (asset.bytes ?? 0) <= 0 || (asset.bytes ?? 0) > rule.maxBytes || (asset.folder && asset.folder !== `climento/bookings/${body.bookingId}/chat`)) return NextResponse.json({ error: "Uploaded file failed privacy, format or size verification." }, { status: 400 });
    const existing = await prisma.mediaAsset.findFirst({ where: { storage: "CLOUDINARY", storageKey: body.publicId }, select: { id: true } });
    if (existing) return NextResponse.json({ error: "This upload has already been registered." }, { status: 409 });
    const created = await prisma.mediaAsset.create({ data: { ownerId: session.user.id, bookingId: body.bookingId, type: rule.mediaType, visibility: "PRIVATE", storage: "CLOUDINARY", storageKey: body.publicId, mimeType: rule.mimeType, sizeBytes: asset.bytes!, status: "READY", altText: sanitizeBookingChatFileName(body.fileName) }, select: { id: true } });
    await prisma.auditLog.create({ data: { actorId: session.user.id, action: "messaging.attachment_uploaded", entityType: "MediaAsset", entityId: created.id, metadata: { bookingId: body.bookingId, mimeType: rule.mimeType, sizeBytes: asset.bytes } } });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const limited = error instanceof RateLimitedError;
    const missing = error instanceof Error && error.message.includes("Missing required environment");
    return NextResponse.json({ error: limited ? "Too many uploads. Please wait." : missing ? "Private storage is not configured." : "Upload confirmation failed." }, { status: limited ? 429 : missing ? 503 : 401, headers: { "Cache-Control": "no-store" } });
  }
}
