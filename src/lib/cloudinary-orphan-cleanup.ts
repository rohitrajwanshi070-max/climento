import { createHash } from "node:crypto";

export type CloudinaryListedAsset = {
  public_id?: string;
  type?: string;
  created_at?: string;
};

/** Only private Climento dispute assets older than the grace period qualify. */
export function isEligibleCloudinaryOrphan(
  asset: CloudinaryListedAsset,
  referencedStorageKeys: ReadonlySet<string>,
  cutoff: Date,
): asset is CloudinaryListedAsset & { public_id: string; created_at: string } {
  const publicId = asset.public_id;
  if (asset.type !== "authenticated" || typeof publicId !== "string" ||
      !publicId.startsWith("climento/disputes/") ||
      publicId.includes("\\") || /[\u0000-\u001f\u007f]/.test(publicId) ||
      publicId.slice("climento/disputes/".length).split("/").some((part) => !part || part === "." || part === "..") ||
      referencedStorageKeys.has(publicId) || typeof asset.created_at !== "string") return false;
  const createdAt = new Date(asset.created_at);
  return Number.isFinite(createdAt.getTime()) && createdAt < cutoff;
}

export function cloudinaryDestroyParams(publicId: string, timestamp: number, apiSecret: string) {
  const params = { public_id: publicId, timestamp, type: "authenticated" };
  const canonical = Object.entries(params).sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${String(value)}`).join("&");
  // Cloudinary destroy signatures use SHA-1 over sorted parameters + API secret.
  return { ...params, signature: createHash("sha1").update(canonical + apiSecret).digest("hex") };
}
