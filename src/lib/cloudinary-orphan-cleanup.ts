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
  if (asset.type !== "authenticated" || typeof asset.public_id !== "string" ||
      !asset.public_id.startsWith("climento/disputes/") || referencedStorageKeys.has(asset.public_id) ||
      typeof asset.created_at !== "string") return false;
  const createdAt = new Date(asset.created_at);
  return Number.isFinite(createdAt.getTime()) && createdAt < cutoff;
}

export function cloudinaryDestroyParams(publicId: string, timestamp: number, apiSecret: string) {
  const params = { public_id: publicId, timestamp, type: "authenticated" };
  const canonical = Object.entries(params).sort(([a], [b]) => a.localeCompare(b))
    .map(([key, value]) => `${key}=${String(value)}`).join("&");
  // Cloudinary destroy signatures use SHA-1 over sorted parameters + API secret.
  const { createHash } = require("node:crypto") as typeof import("node:crypto");
  return { ...params, signature: createHash("sha1").update(canonical + apiSecret).digest("hex") };
}
