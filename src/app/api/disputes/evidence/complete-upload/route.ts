import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { requireEnv } from "@/lib/env";
import { isSameOriginRequest } from "@/lib/security/origin";
import { readJsonBody } from "@/lib/security/request-body";
import { createDisputeEvidenceRecord, getDisputeEvidenceUploadContext } from "@/features/disputes/service";
import { getDisputeEvidenceRuleForFormat, isValidDisputeEvidenceStorageKey, sanitizeDisputeEvidenceFileName } from "@/lib/dispute-evidence-policy";

export const runtime = "nodejs";
export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  try {
    const session = await assertSession(["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER", "ADMIN", "SUPER_ADMIN"]);
    if (!session.user.emailVerified) return NextResponse.json({ error: "Verify your email before uploading dispute evidence." }, { status: 403 });
    await enforceSharedRateLimit("account", session.user.id);
    const body = await readJsonBody(request, 4_096) as { disputeId?: unknown; publicId?: unknown; resourceType?: unknown; originalName?: unknown } | null;
    if (!body || typeof body.disputeId !== "string" || body.disputeId.length > 64 ||
      typeof body.publicId !== "string" || body.publicId.length > 300 || typeof body.resourceType !== "string" ||
      typeof body.originalName !== "string" || body.originalName.length > 180) {
      return NextResponse.json({ error: "Invalid evidence confirmation." }, { status: 400 });
    }
    const dispute = await getDisputeEvidenceUploadContext(session.user.id, session.user.role, body.disputeId);
    if (!dispute) return NextResponse.json({ error: "Active dispute not found in your account." }, { status: 404 });
    const cloudName = requireEnv("CLOUDINARY_CLOUD_NAME");
    const apiKey = requireEnv("CLOUDINARY_API_KEY");
    if (!isValidDisputeEvidenceStorageKey(body.publicId, dispute.id)) {
      return NextResponse.json({ error: "Evidence ownership could not be verified." }, { status: 403 });
    }
    if (!["image", "video", "raw"].includes(body.resourceType)) return NextResponse.json({ error: "Unsupported evidence type." }, { status: 400 });
    const resourceUrl = `https://api.cloudinary.com/v1_1/${cloudName}/resources/${body.resourceType}/authenticated/${body.publicId.split("/").map(encodeURIComponent).join("/")}`;
    const response = await fetch(resourceUrl, { headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:${requireEnv("CLOUDINARY_API_SECRET")}`).toString("base64")}` }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return NextResponse.json({ error: "Cloud storage could not verify this private upload." }, { status: 400 });
    const asset = await response.json() as { public_id?: string; resource_type?: string; type?: string; format?: string; bytes?: number; folder?: string };
    const format = typeof asset.format === "string" ? asset.format.toLowerCase() : "";
    const rule = getDisputeEvidenceRuleForFormat(format);
    if (!rule || asset.public_id !== body.publicId || asset.resource_type !== body.resourceType || asset.type !== "authenticated" ||
      rule.resourceType !== body.resourceType || !Number.isSafeInteger(asset.bytes) || (asset.bytes ?? 0) <= 0 || (asset.bytes ?? 0) > rule.maxBytes ||
      (asset.folder && asset.folder !== `climento/disputes/${dispute.id}`)) {
      return NextResponse.json({ error: "Evidence failed file type, size or privacy verification." }, { status: 400 });
    }
    const result = await createDisputeEvidenceRecord({
      userId: session.user.id, role: session.user.role, disputeId: dispute.id, storageKey: body.publicId,
      resourceType: body.resourceType, format, mimeType: rule.mimeType, originalName: sanitizeDisputeEvidenceFileName(body.originalName), sizeBytes: asset.bytes!,
    });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 409 });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const missingConfig = error instanceof Error && error.message.includes("Missing required environment");
    const limited = error instanceof RateLimitedError;
    return NextResponse.json({ error: missingConfig ? "Private media storage is not configured." : limited ? "Too many uploads. Please wait and try again." : "Evidence confirmation failed. Please try again." }, { status: missingConfig ? 503 : limited ? 429 : 401, headers: { "Cache-Control": "no-store" } });
  }
}
