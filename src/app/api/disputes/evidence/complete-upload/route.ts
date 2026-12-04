import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { requireEnv } from "@/lib/env";
import { isSameOriginRequest } from "@/lib/security/origin";
import { readJsonBody } from "@/lib/security/request-body";
import { createDisputeEvidenceRecord, getDisputeEvidenceUploadContext } from "@/features/disputes/service";

export const runtime = "nodejs";
const FORMATS: Record<string, { resourceType: "image" | "video" | "raw"; mimeType: string; maxBytes: number }> = {
  jpg: { resourceType: "image", mimeType: "image/jpeg", maxBytes: 10 * 1024 * 1024 },
  jpeg: { resourceType: "image", mimeType: "image/jpeg", maxBytes: 10 * 1024 * 1024 },
  png: { resourceType: "image", mimeType: "image/png", maxBytes: 10 * 1024 * 1024 },
  webp: { resourceType: "image", mimeType: "image/webp", maxBytes: 10 * 1024 * 1024 },
  mp4: { resourceType: "video", mimeType: "video/mp4", maxBytes: 50 * 1024 * 1024 },
  mov: { resourceType: "video", mimeType: "video/quicktime", maxBytes: 50 * 1024 * 1024 },
  webm: { resourceType: "video", mimeType: "video/webm", maxBytes: 50 * 1024 * 1024 },
  pdf: { resourceType: "raw", mimeType: "application/pdf", maxBytes: 10 * 1024 * 1024 },
};
function safeName(value: string) { return value.replaceAll("\\", "_").replace(/[\/\x00-\x1f\x7f]/g, "_").trim().slice(0, 180) || "evidence"; }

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
    const prefix = `climento/disputes/${dispute.id}/`;
    if (!body.publicId.startsWith(prefix) || body.publicId.split("/").some(part => !part || part === "." || part === ".." || !/^[A-Za-z0-9_-]+$/.test(part)) ||
      !/^[0-9a-f-]{36}$/i.test(body.publicId.slice(prefix.length))) {
      return NextResponse.json({ error: "Evidence ownership could not be verified." }, { status: 403 });
    }
    if (!["image", "video", "raw"].includes(body.resourceType)) return NextResponse.json({ error: "Unsupported evidence type." }, { status: 400 });
    const resourceUrl = `https://api.cloudinary.com/v1_1/${cloudName}/resources/${body.resourceType}/authenticated/${body.publicId.split("/").map(encodeURIComponent).join("/")}`;
    const response = await fetch(resourceUrl, { headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:${requireEnv("CLOUDINARY_API_SECRET")}`).toString("base64")}` }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!response.ok) return NextResponse.json({ error: "Cloud storage could not verify this private upload." }, { status: 400 });
    const asset = await response.json() as { public_id?: string; resource_type?: string; type?: string; format?: string; bytes?: number; folder?: string };
    const format = typeof asset.format === "string" ? asset.format.toLowerCase() : "";
    const rule = FORMATS[format];
    if (!rule || asset.public_id !== body.publicId || asset.resource_type !== body.resourceType || asset.type !== "authenticated" ||
      rule.resourceType !== body.resourceType || !Number.isSafeInteger(asset.bytes) || (asset.bytes ?? 0) <= 0 || (asset.bytes ?? 0) > rule.maxBytes ||
      (asset.folder && asset.folder !== prefix.slice(0, -1))) {
      return NextResponse.json({ error: "Evidence failed file type, size or privacy verification." }, { status: 400 });
    }
    const result = await createDisputeEvidenceRecord({
      userId: session.user.id, role: session.user.role, disputeId: dispute.id, storageKey: body.publicId,
      resourceType: body.resourceType, format, mimeType: rule.mimeType, originalName: safeName(body.originalName), sizeBytes: asset.bytes!,
    });
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 409 });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const missingConfig = error instanceof Error && error.message.includes("Missing required environment");
    const limited = error instanceof RateLimitedError;
    return NextResponse.json({ error: missingConfig ? "Private media storage is not configured." : limited ? "Too many uploads. Please wait and try again." : "Evidence confirmation failed. Please try again." }, { status: missingConfig ? 503 : limited ? 429 : 401, headers: { "Cache-Control": "no-store" } });
  }
}
