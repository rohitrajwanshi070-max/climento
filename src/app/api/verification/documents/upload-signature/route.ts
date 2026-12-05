import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { requireEnv } from "@/lib/env";
import { signCloudinaryParams } from "@/lib/cloudinary-signature";
import { getVerificationDocumentRule } from "@/lib/verification-document-policy";
import { isSameOriginRequest } from "@/lib/security/origin";
import { readJsonBody } from "@/lib/security/request-body";
import { prisma } from "@/lib/prisma";
export const runtime = "nodejs";
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  try {
    const { user } = await assertSession(["PROVIDER", "AGENCY_OWNER"]);
    if (!user.emailVerified) return NextResponse.json({ error: "Verify your email before uploading identity documents." }, { status: 403 });
    await enforceSharedRateLimit("account", user.id);
    const body = await readJsonBody(request, 2048) as { verificationRequestId?: unknown; mimeType?: unknown; sizeBytes?: unknown; fileName?: unknown } | null;
    if (!body || typeof body.verificationRequestId !== "string" || body.verificationRequestId.length > 64 || typeof body.mimeType !== "string" || typeof body.sizeBytes !== "number" || typeof body.fileName !== "string" || body.fileName.length > 160) return NextResponse.json({ error: "Invalid identity document request." }, { status: 400 });
    const requestRecord = await prisma.verificationRequest.findFirst({ where: { id: body.verificationRequestId, submittedById: user.id, status: "PENDING" }, select: { id: true, documents: { where: { deletedAt: null }, select: { sizeBytes: true } } } });
    if (!requestRecord) return NextResponse.json({ error: "Pending verification request not found in your account." }, { status: 404 });
    if (requestRecord.documents.length >= 5) return NextResponse.json({ error: "A verification request can contain at most five identity documents." }, { status: 409 });
    const used = requestRecord.documents.reduce((sum, doc) => sum + doc.sizeBytes, 0);
    const rule = getVerificationDocumentRule(body.mimeType, body.sizeBytes);
    if (!rule) return NextResponse.json({ error: "Only PDF, JPG and PNG files up to 10 MB are accepted." }, { status: 400 });
    if (used + body.sizeBytes > 30 * 1024 * 1024) return NextResponse.json({ error: "Combined identity documents cannot exceed 30 MB." }, { status: 409 });
    const cloudName = requireEnv("CLOUDINARY_CLOUD_NAME"), apiKey = requireEnv("CLOUDINARY_API_KEY"), apiSecret = requireEnv("CLOUDINARY_API_SECRET");
    const timestamp = Math.floor(Date.now() / 1000), folder = `climento/verification/${requestRecord.id}`, publicId = randomUUID();
    const params = { allowed_formats: rule.format, folder, overwrite: "false", public_id: publicId, timestamp };
    const signature = signCloudinaryParams(params, apiSecret);
    return NextResponse.json({ uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/${rule.resourceType}/authenticated`, cloudName, apiKey, timestamp, folder, publicId, allowedFormats: rule.format, signature, resourceType: rule.resourceType }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const limited = error instanceof RateLimitedError;
    const missing = error instanceof Error && error.message.includes("Missing required environment");
    return NextResponse.json({ error: limited ? "Too many uploads. Please wait." : missing ? "Private storage is not configured." : "Please sign in and try again." }, { status: limited ? 429 : missing ? 503 : 401 });
  }
}
