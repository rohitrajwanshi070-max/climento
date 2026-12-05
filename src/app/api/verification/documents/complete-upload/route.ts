import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { requireEnv } from "@/lib/env";
import { signCloudinaryParams } from "@/lib/cloudinary-signature";
import { getVerificationDocumentRule, isValidVerificationStorageKey, sanitizeVerificationDocumentName } from "@/lib/verification-document-policy";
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
    const body = await readJsonBody(request, 4096) as { verificationRequestId?: unknown; publicId?: unknown; resourceType?: unknown; mimeType?: unknown; sizeBytes?: unknown; fileName?: unknown } | null;
    if (!body || typeof body.verificationRequestId !== "string" || typeof body.publicId !== "string" || typeof body.resourceType !== "string" || typeof body.mimeType !== "string" || typeof body.sizeBytes !== "number" || typeof body.fileName !== "string") return NextResponse.json({ error: "Invalid identity document confirmation." }, { status: 400 });
    const requestRecord = await prisma.verificationRequest.findFirst({ where: { id: body.verificationRequestId, submittedById: user.id, status: "PENDING" }, select: { id: true } });
    if (!requestRecord) return NextResponse.json({ error: "Pending verification request not found in your account." }, { status: 404 });
    const rule = getVerificationDocumentRule(body.mimeType, body.sizeBytes);
    if (!rule || rule.resourceType !== body.resourceType || !isValidVerificationStorageKey(body.publicId, requestRecord.id)) return NextResponse.json({ error: "Identity document ownership or format could not be verified." }, { status: 400 });
    const cloudName = requireEnv("CLOUDINARY_CLOUD_NAME"), apiKey = requireEnv("CLOUDINARY_API_KEY"), apiSecret = requireEnv("CLOUDINARY_API_SECRET");
    const metadataUrl = `https://api.cloudinary.com/v1_1/${cloudName}/resources/${rule.resourceType}/authenticated/${body.publicId.split("/").map(encodeURIComponent).join("/")}`;
    const metadataResponse = await fetch(metadataUrl, { headers: { Authorization: `Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}` }, cache: "no-store", signal: AbortSignal.timeout(10000) });
    if (!metadataResponse.ok) return NextResponse.json({ error: "Private storage could not verify the uploaded file." }, { status: 400 });
    const asset = await metadataResponse.json() as { public_id?: string; resource_type?: string; type?: string; format?: string; bytes?: number; folder?: string };
    const format = (asset.format ?? "").toLowerCase();
    if (asset.public_id !== body.publicId || asset.resource_type !== rule.resourceType || asset.type !== "authenticated" || !rule.format.split(",").includes(format) || !Number.isSafeInteger(asset.bytes) || (asset.bytes ?? 0) <= 0 || (asset.bytes ?? 0) > rule.maxBytes || (asset.folder && asset.folder !== `climento/verification/${requestRecord.id}`)) return NextResponse.json({ error: "Identity document failed privacy, format or size checks." }, { status: 400 });
    const document = await prisma.verificationDocument.create({ data: { verificationRequestId: requestRecord.id, uploadedById: user.id, storage: "CLOUDINARY", storageKey: body.publicId, mimeType: rule.mimeType, originalName: sanitizeVerificationDocumentName(body.fileName), sizeBytes: asset.bytes!, scanStatus: "PENDING_SCAN" }, select: { id: true } });
    const scannerUrl = requireEnv("MALWARE_SCANNER_URL"), scannerToken = requireEnv("MALWARE_SCANNER_TOKEN");
    const parsedScanner = new URL(scannerUrl);
    if (parsedScanner.protocol !== "https:" && parsedScanner.hostname !== "localhost") throw new Error("MALWARE_SCANNER_URL must use HTTPS.");
    const timestamp = Math.floor(Date.now() / 1000), expiresAt = timestamp + 5 * 60;
    const downloadParams = { attachment: "true", expires_at: expiresAt, format, public_id: body.publicId, timestamp, type: "authenticated" };
    const signature = signCloudinaryParams(downloadParams, apiSecret);
    const downloadQuery = new URLSearchParams({ ...Object.fromEntries(Object.entries(downloadParams).map(([key, value]) => [key, String(value)])), api_key: apiKey, signature });
    const downloadUrl = `https://api.cloudinary.com/v1_1/${cloudName}/${rule.resourceType}/download?${downloadQuery.toString()}`;
    const fileResponse = await fetch(downloadUrl, { cache: "no-store", signal: AbortSignal.timeout(15000) });
    if (!fileResponse.ok) throw new Error("Private identity document could not be read for malware scanning.");
    const bytes = new Uint8Array(await fileResponse.arrayBuffer());
    if (bytes.byteLength !== asset.bytes) throw new Error("Identity document byte count did not match the verified storage record.");
    const form = new FormData();
    form.append("file", new Blob([bytes], { type: rule.mimeType }), sanitizeVerificationDocumentName(body.fileName));
    const scanResponse = await fetch(scannerUrl, { method: "POST", headers: { Authorization: `Bearer ${scannerToken}` }, body: form, cache: "no-store", signal: AbortSignal.timeout(30000) });
    if (!scanResponse.ok) throw new Error(`Malware scanner returned HTTP ${scanResponse.status}.`);
    const scan = await scanResponse.json() as { clean?: boolean; infected?: boolean; engine?: string; signature?: string };
    if (scan.clean !== true && scan.infected !== true) throw new Error("Malware scanner response was not conclusive.");
    const scanStatus = scan.clean ? "CLEAN" : "INFECTED";
    await prisma.verificationDocument.update({ where: { id: document.id }, data: { scanStatus, scanProvider: (scan.engine || "configured-scanner").slice(0, 80), scanResult: (scan.signature || (scan.clean ? "clean" : "infected")).slice(0, 160), scannedAt: new Date() } });
    await prisma.auditLog.create({ data: { actorId: user.id, action: scan.clean ? "verification.document_scanned_clean" : "verification.document_quarantined", entityType: "VerificationDocument", entityId: document.id, metadata: { verificationRequestId: requestRecord.id, mimeType: rule.mimeType, sizeBytes: asset.bytes, scanner: scan.engine ?? "configured-scanner" } } });
    return NextResponse.json({ ok: scan.clean, scanStatus, error: scan.clean ? undefined : "The file was flagged by malware scanning and cannot be reviewed." }, { status: scan.clean ? 201 : 422, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const limited = error instanceof RateLimitedError;
    const missing = error instanceof Error && error.message.includes("Missing required environment");
    return NextResponse.json({ error: limited ? "Too many uploads. Please wait." : missing ? "Private storage or malware scanning is not configured. The file remains quarantined." : "Identity document upload or malware scanning failed. The file will not be available for review." }, { status: limited ? 429 : missing ? 503 : 400, headers: { "Cache-Control": "no-store" } });
  }
}
