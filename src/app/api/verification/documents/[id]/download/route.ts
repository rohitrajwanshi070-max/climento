import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireEnv } from "@/lib/env";
import { signCloudinaryParams } from "@/lib/cloudinary-signature";
export const runtime = "nodejs";
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await assertSession(["PROVIDER", "AGENCY_OWNER", "ADMIN", "SUPER_ADMIN"]);
    await enforceSharedRateLimit("messageHistory", user.id);
    const { id } = await params;
    const isAdmin = user.role === "ADMIN" || user.role === "SUPER_ADMIN";
    const document = await prisma.verificationDocument.findFirst({
      where: { id, scanStatus: "CLEAN", deletedAt: null, ...(isAdmin ? {} : { verificationRequest: { submittedById: user.id } }) },
      select: { id: true, storageKey: true, mimeType: true, verificationRequestId: true },
    });
    if (!document) return NextResponse.json({ error: "Document not found or not cleared for review." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    const cloudName = requireEnv("CLOUDINARY_CLOUD_NAME"), apiKey = requireEnv("CLOUDINARY_API_KEY"), apiSecret = requireEnv("CLOUDINARY_API_SECRET");
    const timestamp = Math.floor(Date.now() / 1000), expiresAt = timestamp + 5 * 60;
    const format = document.mimeType === "application/pdf" ? "pdf" : document.mimeType === "image/jpeg" ? "jpg" : "png";
    const resourceType = document.mimeType === "application/pdf" ? "raw" : "image";
    const signed = { attachment: "true", expires_at: expiresAt, format, public_id: document.storageKey, timestamp, type: "authenticated" };
    const signature = signCloudinaryParams(signed, apiSecret);
    const query = new URLSearchParams({ ...Object.fromEntries(Object.entries(signed).map(([key,value])=>[key,String(value)])), api_key: apiKey, signature });
    await prisma.auditLog.create({ data: { actorId: user.id, action: "verification.document_downloaded", entityType: "VerificationDocument", entityId: document.id, metadata: { verificationRequestId: document.verificationRequestId } } });
    return NextResponse.redirect(`https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/download?${query.toString()}`, { status: 302, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
  } catch (error) {
    const limited = error instanceof RateLimitedError;
    return NextResponse.json({ error: limited ? "Too many downloads. Please wait." : "You do not have access to this document." }, { status: limited ? 429 : 401, headers: { "Cache-Control": "no-store" } });
  }
}
