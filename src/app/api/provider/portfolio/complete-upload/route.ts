import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { requireEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { isSameOriginRequest } from "@/lib/security/origin";
import { readJsonBody } from "@/lib/security/request-body";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isSameOriginRequest(request)) return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403 });
  try {
    const session = await assertSession(["PROVIDER"]);
    await enforceSharedRateLimit("account", session.user.id);
    const body = await readJsonBody(request, 4_096) as { portfolioId?: unknown; publicId?: unknown; resourceType?: unknown } | null;
    if (!body || typeof body.portfolioId !== "string" || body.portfolioId.length < 1 || body.portfolioId.length > 64 ||
      typeof body.publicId !== "string" || body.publicId.length < 1 || body.publicId.length > 300 ||
      !["image", "video"].includes(typeof body.resourceType === "string" ? body.resourceType : "")) {
      return NextResponse.json({ error: "Invalid media confirmation." }, { status: 400 });
    }
    const resourceType = body.resourceType as "image" | "video";
    if (body.publicId.split("/").some((segment) => !segment || segment === "." || segment === ".." || !/^[a-zA-Z0-9_-]+$/.test(segment))) {
      return NextResponse.json({ error: "Invalid media identifier." }, { status: 400 });
    }
    const portfolio = await prisma.portfolio.findFirst({
      where: { id: body.portfolioId, provider: { userId: session.user.id } },
      select: { id: true, providerId: true },
    });
    if (!portfolio?.providerId) return NextResponse.json({ error: "Portfolio project not found." }, { status: 404 });

    const expectedPrefix = `climento/providers/${portfolio.providerId}/portfolio/${portfolio.id}/`;
    if (!body.publicId.startsWith(expectedPrefix)) return NextResponse.json({ error: "Media ownership could not be verified." }, { status: 403 });

    const cloudName = requireEnv("CLOUDINARY_CLOUD_NAME");
    const apiKey = requireEnv("CLOUDINARY_API_KEY");
    const apiSecret = requireEnv("CLOUDINARY_API_SECRET");
    const resourceUrl = `https://api.cloudinary.com/v1_1/${cloudName}/resources/${resourceType}/upload/${body.publicId.split("/").map(encodeURIComponent).join("/")}`;
    const verified = await fetch(resourceUrl, {
      headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}` },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
    if (!verified.ok) return NextResponse.json({ error: "Cloud storage could not verify this upload." }, { status: 400 });
    const resource = await verified.json() as { public_id: string; secure_url: string; bytes: number; format: string; width?: number; height?: number; duration?: number; resource_type: string };
    const allowedFormats = resourceType === "image" ? ["jpg", "jpeg", "png", "webp"] : ["mp4", "mov", "webm"];
    const expectedResourceType = resourceType;
    const expectedUrlPrefix = `https://res.cloudinary.com/${cloudName}/`;
    if (resource.public_id !== body.publicId || resource.resource_type !== expectedResourceType ||
      !resource.secure_url?.startsWith(expectedUrlPrefix) || !Number.isSafeInteger(resource.bytes) || resource.bytes <= 0 ||
      typeof resource.format !== "string" || !allowedFormats.includes(resource.format.toLowerCase()) ||
      resource.bytes > (resourceType === "image" ? 15 : 100) * 1024 * 1024 ||
      !Number.isSafeInteger(resource.width) || !Number.isSafeInteger(resource.height) ||
      (resource.width ?? 0) < 64 || (resource.height ?? 0) < 64 ||
      (resource.width ?? 0) > 12_000 || (resource.height ?? 0) > 12_000 ||
      (resourceType === "video" && (!Number.isFinite(resource.duration) || (resource.duration ?? 0) <= 0 || (resource.duration ?? 0) > 1_800))) {
      return NextResponse.json({ error: "Uploaded media failed security checks." }, { status: 400 });
    }

    const type = resourceType === "image" ? "IMAGE" : "VIDEO";
    await prisma.mediaAsset.upsert({
      where: { storage_storageKey: { storage: "CLOUDINARY", storageKey: body.publicId } },
      create: {
        ownerId: session.user.id, portfolioId: portfolio.id, type, visibility: "PRIVATE", storage: "CLOUDINARY",
        storageKey: body.publicId, publicUrl: resource.secure_url, mimeType: `${resourceType}/${resource.format}`,
        sizeBytes: resource.bytes, width: resource.width ?? null, height: resource.height ?? null,
        durationSeconds: resource.duration ? Math.round(resource.duration) : null, status: "READY",
      },
      update: { ownerId: session.user.id, portfolioId: portfolio.id, type, publicUrl: resource.secure_url, sizeBytes: resource.bytes, status: "READY" },
    });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const missingConfig = error instanceof Error && error.message.includes("Missing required environment");
    return NextResponse.json({ error: missingConfig ? "Cloudinary credentials are not configured on the server." : "Upload confirmation failed. Please try again." }, { status: missingConfig ? 503 : 401, headers: { "Cache-Control": "no-store" } });
  }
}
