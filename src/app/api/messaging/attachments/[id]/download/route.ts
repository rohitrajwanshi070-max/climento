import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireEnv } from "@/lib/env";
import { signCloudinaryParams } from "@/lib/cloudinary-signature";
import { getBookingRealtimeChannel } from "@/features/messaging/service";
export const runtime = "nodejs";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await assertSession(["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER"]);
    if (!session.user.emailVerified) return NextResponse.json({ error: "Verify your email to download files." }, { status: 403, headers: { "Cache-Control": "no-store" } });
    await enforceSharedRateLimit("messageHistory", session.user.id);
    const { id } = await params;
    const asset = await prisma.mediaAsset.findFirst({ where: { id, visibility: "PRIVATE", status: "READY", storage: "CLOUDINARY", bookingId: { not: null } }, select: { id: true, bookingId: true, storageKey: true, mimeType: true, type: true } });
    if (!asset?.bookingId || !await getBookingRealtimeChannel(session.user.id, asset.bookingId)) return NextResponse.json({ error: "Attachment not found." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    await prisma.auditLog.create({ data: { actorId: session.user.id, action: "messaging.attachment_downloaded", entityType: "MediaAsset", entityId: asset.id, metadata: { bookingId: asset.bookingId, mimeType: asset.mimeType } } });
    const cloudName = requireEnv("CLOUDINARY_CLOUD_NAME"), apiKey = requireEnv("CLOUDINARY_API_KEY"), apiSecret = requireEnv("CLOUDINARY_API_SECRET");
    const timestamp = Math.floor(Date.now() / 1000), expiresAt = timestamp + 10 * 60;
    const formatByMime: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
    const format = formatByMime[asset.mimeType];
    if (!format || (asset.type === "IMAGE") !== asset.mimeType.startsWith("image/")) return NextResponse.json({ error: "Attachment format is not supported." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    const resourceType = asset.type === "IMAGE" ? "image" : "raw";
    const signedParams = { attachment: "true", expires_at: expiresAt, format, public_id: asset.storageKey, timestamp, type: "authenticated" };
    const signature = signCloudinaryParams(signedParams, apiSecret);
    const query = new URLSearchParams({ ...Object.fromEntries(Object.entries(signedParams).map(([key, value]) => [key, String(value)])), api_key: apiKey, signature });
    const url = `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/download?${query.toString()}`;
    return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
  } catch (error) {
    const limited = error instanceof RateLimitedError;
    return NextResponse.json({ error: limited ? "Too many downloads. Please wait." : "You do not have access to this attachment." }, { status: limited ? 429 : 401, headers: { "Cache-Control": "no-store" } });
  }
}
