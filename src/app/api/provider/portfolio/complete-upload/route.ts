import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceRateLimit } from "@/lib/auth/limits";
import { requireEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const session = await assertSession(["PROVIDER"]);
    enforceRateLimit("account", session.user.id);
    const body = await request.json() as { portfolioId?: string; publicId?: string; resourceType?: string };
    if (!body.portfolioId || !body.publicId || !["image", "video"].includes(body.resourceType || "")) {
      return NextResponse.json({ error: "Invalid media confirmation." }, { status: 400 });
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
    const resourceUrl = `https://api.cloudinary.com/v1_1/${cloudName}/resources/${body.resourceType}/upload/${body.publicId.split("/").map(encodeURIComponent).join("/")}`;
    const verified = await fetch(resourceUrl, {
      headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}` },
      cache: "no-store",
    });
    if (!verified.ok) return NextResponse.json({ error: "Cloud storage could not verify this upload." }, { status: 400 });
    const resource = await verified.json() as { public_id: string; secure_url: string; bytes: number; format: string; width?: number; height?: number; duration?: number; resource_type: string };
    const allowedFormats = body.resourceType === "image" ? ["jpg", "jpeg", "png", "webp"] : ["mp4", "mov", "webm"];
    if (resource.public_id !== body.publicId || resource.bytes <= 0 || !allowedFormats.includes(resource.format.toLowerCase()) || resource.bytes > (body.resourceType === "image" ? 15 : 100) * 1024 * 1024) {
      return NextResponse.json({ error: "Uploaded media failed security checks." }, { status: 400 });
    }

    const type = body.resourceType === "image" ? "IMAGE" : "VIDEO";
    await prisma.mediaAsset.upsert({
      where: { storage_storageKey: { storage: "CLOUDINARY", storageKey: body.publicId } },
      create: {
        ownerId: session.user.id, portfolioId: portfolio.id, type, visibility: "PRIVATE", storage: "CLOUDINARY",
        storageKey: body.publicId, publicUrl: resource.secure_url, mimeType: `${body.resourceType}/${resource.format}`,
        sizeBytes: resource.bytes, width: resource.width ?? null, height: resource.height ?? null,
        durationSeconds: resource.duration ? Math.round(resource.duration) : null, status: "READY",
      },
      update: { publicUrl: resource.secure_url, sizeBytes: resource.bytes, status: "READY" },
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    const missingConfig = error instanceof Error && error.message.includes("Missing required environment");
    return NextResponse.json({ error: missingConfig ? "Cloudinary credentials are not configured on the server." : "Upload confirmation failed. Please try again." }, { status: missingConfig ? 503 : 401 });
  }
}
