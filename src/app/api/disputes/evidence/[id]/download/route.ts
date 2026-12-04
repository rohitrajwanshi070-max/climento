import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requireEnv } from "@/lib/env";
import { signCloudinaryParams } from "@/lib/cloudinary-signature";
import { getDisputeEvidenceForDownload } from "@/features/disputes/service";

export const runtime = "nodejs";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await assertSession(["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER", "ADMIN", "SUPER_ADMIN"]);
    if (!session.user.emailVerified) return NextResponse.json({ error: "Verify your email to access dispute evidence." }, { status: 403, headers: { "Cache-Control": "no-store" } });
    await enforceSharedRateLimit("account", session.user.id);
    const { id } = await params;
    const evidence = await getDisputeEvidenceForDownload(session.user.id, session.user.role, id);
    if (!evidence || evidence.storage !== "CLOUDINARY") return NextResponse.json({ error: "Evidence file not found." }, { status: 404, headers: { "Cache-Control": "no-store" } });
    await prisma.auditLog.create({ data: { actorId: session.user.id, action: "dispute.evidence.download", entityType: "DisputeEvidence", entityId: evidence.id, metadata: { disputeId: evidence.dispute.id, format: evidence.format } } });
    const cloudName = requireEnv("CLOUDINARY_CLOUD_NAME");
    const apiKey = requireEnv("CLOUDINARY_API_KEY");
    const apiSecret = requireEnv("CLOUDINARY_API_SECRET");
    const timestamp = Math.floor(Date.now() / 1000);
    const expiresAt = timestamp + 10 * 60;
    const signedParams = { attachment: "true", expires_at: expiresAt, format: evidence.format, public_id: evidence.storageKey, timestamp, type: "authenticated" };
    const signature = signCloudinaryParams(signedParams, apiSecret);
    const query = new URLSearchParams({ ...Object.fromEntries(Object.entries(signedParams).map(([key, value]) => [key, String(value)])), api_key: apiKey, signature });
    const url = `https://api.cloudinary.com/v1_1/${cloudName}/${evidence.resourceType}/download?${query.toString()}`;
    return NextResponse.redirect(url, { status: 302, headers: { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" } });
  } catch (error) {
    const limited = error instanceof RateLimitedError;
    return NextResponse.json({ error: limited ? "Too many downloads. Please wait and try again." : "You do not have access to this evidence file." }, { status: limited ? 429 : 401, headers: { "Cache-Control": "no-store" } });
  }
}
