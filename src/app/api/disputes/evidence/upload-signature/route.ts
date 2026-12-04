import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { getEnv, requireEnv } from "@/lib/env";
import { isSameOriginRequest } from "@/lib/security/origin";
import { readJsonBody } from "@/lib/security/request-body";
import { signCloudinaryParams } from "@/lib/cloudinary-signature";
import { getDisputeEvidenceUploadContext } from "@/features/disputes/service";

export const runtime = "nodejs";
const FILE_RULES: Record<string, { resourceType: "image" | "video" | "raw"; formats: string; maxBytes: number }> = {
  "image/jpeg": { resourceType: "image", formats: "jpg,jpeg", maxBytes: 10 * 1024 * 1024 },
  "image/png": { resourceType: "image", formats: "png", maxBytes: 10 * 1024 * 1024 },
  "image/webp": { resourceType: "image", formats: "webp", maxBytes: 10 * 1024 * 1024 },
  "video/mp4": { resourceType: "video", formats: "mp4", maxBytes: 50 * 1024 * 1024 },
  "video/quicktime": { resourceType: "video", formats: "mov", maxBytes: 50 * 1024 * 1024 },
  "video/webm": { resourceType: "video", formats: "webm", maxBytes: 50 * 1024 * 1024 },
  "application/pdf": { resourceType: "raw", formats: "pdf", maxBytes: 10 * 1024 * 1024 },
};

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  try {
    const session = await assertSession(["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER", "ADMIN", "SUPER_ADMIN"]);
    if (!session.user.emailVerified) return NextResponse.json({ error: "Verify your email before uploading dispute evidence." }, { status: 403 });
    await enforceSharedRateLimit("account", session.user.id);
    const body = await readJsonBody(request, 2_048) as { disputeId?: unknown; mimeType?: unknown; sizeBytes?: unknown; fileName?: unknown } | null;
    if (!body || typeof body.disputeId !== "string" || body.disputeId.length < 1 || body.disputeId.length > 64 ||
      typeof body.mimeType !== "string" || typeof body.sizeBytes !== "number" || !Number.isSafeInteger(body.sizeBytes) ||
      typeof body.fileName !== "string" || body.fileName.length < 1 || body.fileName.length > 180) {
      return NextResponse.json({ error: "Invalid evidence upload request." }, { status: 400 });
    }
    const rule = FILE_RULES[body.mimeType];
    if (!rule || body.sizeBytes <= 0 || body.sizeBytes > rule.maxBytes) {
      return NextResponse.json({ error: "Supported evidence: JPG, PNG, WEBP, MP4, MOV, WEBM or PDF within the stated size limit." }, { status: 400 });
    }
    const dispute = await getDisputeEvidenceUploadContext(session.user.id, session.user.role, body.disputeId);
    if (!dispute) return NextResponse.json({ error: "Active dispute not found in your account." }, { status: 404 });
    if (getEnv().STORAGE_PROVIDER !== "cloudinary") return NextResponse.json({ error: "Private evidence uploads require Cloudinary storage configuration." }, { status: 503 });
    const cloudName = requireEnv("CLOUDINARY_CLOUD_NAME");
    const apiKey = requireEnv("CLOUDINARY_API_KEY");
    const apiSecret = requireEnv("CLOUDINARY_API_SECRET");
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `climento/disputes/${dispute.id}`;
    const publicId = randomUUID();
    const params = { allowed_formats: rule.formats, folder, overwrite: "false", public_id: publicId, timestamp };
    const signature = signCloudinaryParams(params, apiSecret);
    const uploadUrl = `https://api.cloudinary.com/v1_1/${cloudName}/${rule.resourceType}/authenticated`;
    return NextResponse.json({ uploadUrl, cloudName, apiKey, timestamp, folder, publicId, allowedFormats: rule.formats, overwrite: false, signature, resourceType: rule.resourceType }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const missingConfig = error instanceof Error && error.message.includes("Missing required environment");
    const limited = error instanceof RateLimitedError;
    return NextResponse.json({ error: missingConfig ? "Private media storage is not configured." : limited ? "Too many uploads. Please wait and try again." : "Please sign in with a verified account and try again." }, { status: missingConfig ? 503 : limited ? 429 : 401, headers: { "Cache-Control": "no-store" } });
  }
}
