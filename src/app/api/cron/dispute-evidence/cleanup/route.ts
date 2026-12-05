import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { getCloudinaryCleanupCursor, isEligibleCloudinaryOrphan, cloudinaryDestroyParams, type CloudinaryListedAsset } from "@/lib/cloudinary-orphan-cleanup";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(secret ? `Bearer ${secret}` : "");
  return Boolean(secret) && supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

/**
 * Removes only authenticated Cloudinary dispute uploads which are at least
 * 24 hours old and have no matching DisputeEvidence database row. A durable
 * per-resource cursor lets later invocations continue beyond the page budget.
 * Listing failures fail closed; no asset is deleted from an incomplete page.
 */
export async function POST(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    return NextResponse.json({ error: "Private media storage is not configured." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }

  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const stats = { scanned: 0, deleted: 0, retained: 0, failed: 0, incomplete: false };
  const auth = `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}`;

  try {
    for (const resourceType of ["image", "video", "raw"] as const) {
      const previous = await prisma.auditLog.findFirst({
        where: { action: "dispute.evidence.orphan_cleanup.cursor", entityType: "DisputeEvidenceStorage", entityId: resourceType },
        orderBy: { createdAt: "desc" },
        select: { metadata: true },
      });
      let cursor = getCloudinaryCleanupCursor(previous?.metadata, resourceType);
      let pages = 0;
      do {
        // Keep the incoming cursor until every deletion on this page succeeds.
        // A failed destroy must retry this same page on the next cron run.
        const pageCursor = cursor;
        let pageFailed = false;
        const query = new URLSearchParams({ prefix: "climento/disputes/", max_results: "100" });
        if (cursor) query.set("next_cursor", cursor);
        const listingUrl = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/resources/${resourceType}/authenticated?${query.toString()}`;
        const listing = await fetch(listingUrl, { headers: { Authorization: auth }, cache: "no-store", signal: AbortSignal.timeout(15_000) });
        if (!listing.ok) throw new Error(`Cloudinary ${resourceType} listing failed (HTTP ${listing.status}).`);
        const payload = await listing.json() as { resources?: CloudinaryListedAsset[]; next_cursor?: string };
        const assets = Array.isArray(payload.resources) ? payload.resources : [];
        stats.scanned += assets.length;
        const candidates = assets.filter((asset) => isEligibleCloudinaryOrphan(asset, new Set(), cutoff));
        if (candidates.length) {
          const ids = candidates.map((asset) => asset.public_id!);
          const referenced = await prisma.disputeEvidence.findMany({ where: { storageKey: { in: ids } }, select: { storageKey: true } });
          const referencedKeys = new Set(referenced.map((row) => row.storageKey));
          for (const asset of candidates) {
            if (!isEligibleCloudinaryOrphan(asset, referencedKeys, cutoff)) { stats.retained += 1; continue; }
            const timestamp = Math.floor(Date.now() / 1000);
            const signed = cloudinaryDestroyParams(asset.public_id, timestamp, apiSecret);
            const body = new URLSearchParams({ public_id: signed.public_id, timestamp: String(signed.timestamp), type: signed.type, signature: signed.signature, api_key: apiKey });
            const deletion = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${resourceType}/destroy`, {
              method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body,
              cache: "no-store", signal: AbortSignal.timeout(15_000),
            });
            const result = deletion.ok ? await deletion.json() as { result?: string } : null;
            if (result?.result === "ok" || result?.result === "not found") stats.deleted += 1;
            else { stats.failed += 1; pageFailed = true; }
          }
        }
        cursor = pageFailed ? pageCursor : payload.next_cursor;
        pages += 1;
        // Persist the page's incoming cursor when any deletion failed. This
        // makes the next invocation retry the page rather than silently skip
        // an orphan; successful destroys are safe to repeat (not found = done).
        await prisma.auditLog.create({
          data: {
            action: "dispute.evidence.orphan_cleanup.cursor",
            entityType: "DisputeEvidenceStorage",
            entityId: resourceType,
            metadata: {
              resourceType, nextCursor: cursor ?? null,
              completed: !cursor && !pageFailed, pagesProcessed: pages,
              pageRetryRequired: pageFailed, ...stats, checkedAt: new Date().toISOString(),
            },
          },
        });
        if (pageFailed) { stats.incomplete = true; break; }
      } while (cursor && pages < 10);
      if (cursor) stats.incomplete = true;
    }

    await prisma.auditLog.create({
      data: { action: "dispute.evidence.orphan_cleanup", entityType: "DisputeEvidenceStorage", entityId: "cloudinary", metadata: { ...stats, cutoff: cutoff.toISOString(), checkedAt: new Date().toISOString() } },
    });
    return NextResponse.json({ ok: stats.failed === 0 && !stats.incomplete, complete: !stats.incomplete, ...stats, checkedAt: new Date().toISOString() }, {
      status: stats.incomplete ? 202 : 200,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[disputes] orphan evidence cleanup failed", error);
    return NextResponse.json({ error: "Evidence cleanup could not complete safely.", ...stats }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
