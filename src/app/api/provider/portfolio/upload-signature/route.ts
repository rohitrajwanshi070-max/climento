import { createHash, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceRateLimit } from "@/lib/auth/limits";
import { getEnv, requireEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const session = await assertSession(["PROVIDER"]);
    enforceRateLimit("account", session.user.id);
    const body = await request.json() as { portfolioId?: string; resourceType?: string };
    if (!body.portfolioId || !["image", "video"].includes(body.resourceType || "")) {
      return NextResponse.json({ error: "Invalid upload request." }, { status: 400 });
    }
    const portfolio = await prisma.portfolio.findFirst({
      where: { id: body.portfolioId, provider: { userId: session.user.id } },
      select: { id: true, providerId: true },
    });
    if (!portfolio?.providerId) return NextResponse.json({ error: "Portfolio project not found." }, { status: 404 });

    const env = getEnv();
    if (env.STORAGE_PROVIDER !== "cloudinary") {
      return NextResponse.json({ error: "Portfolio uploads currently require Cloudinary storage." }, { status: 503 });
    }
    const cloudName = requireEnv("CLOUDINARY_CLOUD_NAME");
    const apiKey = requireEnv("CLOUDINARY_API_KEY");
    const secret = requireEnv("CLOUDINARY_API_SECRET");
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = `climento/providers/${portfolio.providerId}/portfolio/${portfolio.id}`;
    const publicId = randomUUID();
    const params = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}`;
    const signature = createHash("sha1").update(params + secret).digest("hex");
    return NextResponse.json({ cloudName, apiKey, timestamp, folder, publicId, signature });
  } catch (error) {
    const status = error instanceof Error && error.message.includes("Missing required environment") ? 503 : 401;
    return NextResponse.json({ error: status === 503 ? "Media storage is not configured yet. Add Cloudinary credentials to the server environment." : "Please sign in with a professional account and try again." }, { status });
  }
}
