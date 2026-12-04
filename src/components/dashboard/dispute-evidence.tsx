"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { FileText, Image as ImageIcon, Paperclip, Upload, Video } from "lucide-react";

export type DisputeEvidenceItem = { id: string; originalName: string; format: string; sizeBytes: number; createdAt: Date; uploadedBy?: { name: string } };

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DisputeEvidenceList({ evidence }: { evidence: DisputeEvidenceItem[] }) {
  if (!evidence.length) return <p className="text-xs text-slate-500">No files attached yet.</p>;
  return <ul className="mt-3 space-y-2">{evidence.map((file) => <li key={file.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-midnight/10 bg-white p-3">
    <div className="flex min-w-0 items-center gap-2">{file.format === "pdf" ? <FileText className="h-4 w-4 shrink-0 text-peach-deep"/> : ["mp4","mov","webm"].includes(file.format) ? <Video className="h-4 w-4 shrink-0 text-peach-deep"/> : <ImageIcon className="h-4 w-4 shrink-0 text-peach-deep"/>}<div className="min-w-0"><p className="break-all text-sm font-semibold text-midnight">{file.originalName}</p><p className="text-xs text-slate-500">{formatBytes(file.sizeBytes)} · {file.format.toUpperCase()}{file.uploadedBy ? ` · ${file.uploadedBy.name}` : ""}</p></div></div>
    <a href={`/api/disputes/evidence/${encodeURIComponent(file.id)}/download`} className="inline-flex min-h-9 items-center rounded-full border border-midnight/15 px-3 text-xs font-bold text-midnight hover:bg-ivory">Secure download</a>
  </li>)}</ul>;
}

export function DisputeEvidenceUploader({ disputeId, disabled = false }: { disputeId: string; disabled?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function upload(file?: File) {
    if (!file) return;
    const supported = ["image/jpeg","image/png","image/webp","video/mp4","video/quicktime","video/webm","application/pdf"];
    if (!supported.includes(file.type)) { setMessage("Choose a JPG, PNG, WEBP, MP4, MOV, WEBM or PDF file."); return; }
    const max = file.type.startsWith("video/") ? 50 : 10;
    if (file.size <= 0 || file.size > max * 1024 * 1024) { setMessage(`File must be smaller than ${max} MB.`); return; }
    setBusy(true); setMessage("");
    try {
      const signResponse = await fetch("/api/disputes/evidence/upload-signature", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ disputeId, mimeType: file.type, sizeBytes: file.size, fileName: file.name }) });
      const signed = await signResponse.json() as { error?: string; uploadUrl?: string; apiKey?: string; timestamp?: number; folder?: string; publicId?: string; allowedFormats?: string; overwrite?: boolean; signature?: string; resourceType?: string };
      if (!signResponse.ok || !signed.uploadUrl || !signed.resourceType) throw new Error(signed.error || "Could not prepare a secure upload.");
      const form = new FormData();
      form.append("file", file);
      form.append("api_key", signed.apiKey || "");
      form.append("timestamp", String(signed.timestamp));
      form.append("folder", signed.folder || "");
      form.append("public_id", signed.publicId || "");
      form.append("allowed_formats", signed.allowedFormats || "");
      form.append("overwrite", String(signed.overwrite ?? false));
      form.append("signature", signed.signature || "");
      const cloudResponse = await fetch(signed.uploadUrl, { method: "POST", body: form });
      const cloudResult = await cloudResponse.json() as { public_id?: string; resource_type?: string; error?: { message?: string } };
      if (!cloudResponse.ok || !cloudResult.public_id) throw new Error(cloudResult.error?.message || "Cloud upload failed.");
      const completeResponse = await fetch("/api/disputes/evidence/complete-upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ disputeId, publicId: cloudResult.public_id, resourceType: cloudResult.resource_type, originalName: file.name }) });
      const completed = await completeResponse.json() as { error?: string };
      if (!completeResponse.ok) throw new Error(completed.error || "Could not verify the uploaded file.");
      setMessage("Evidence uploaded securely.");
      router.refresh();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Evidence upload failed. Please try again.");
    } finally { setBusy(false); }
  }
  return <div className="mt-4 rounded-xl border border-dashed border-midnight/20 bg-white p-4">
    <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-midnight"><Paperclip className="h-4 w-4"/> Attach evidence files<input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm,application/pdf" disabled={disabled || busy} className="sr-only" onChange={(event) => { const file = event.target.files?.[0]; void upload(file); event.currentTarget.value = ""; }}/></label>
    <p className="mt-1 text-xs leading-5 text-slate-500">Images and PDFs up to 10 MB; videos up to 50 MB. Files are private and only visible to dispute participants and Climento admins.</p>
    {busy ? <p role="status" className="mt-2 text-xs font-semibold text-slate-600"><Upload className="mr-1 inline h-3.5 w-3.5 animate-pulse"/> Uploading and verifying file…</p> : null}
    {message ? <p role="status" className="mt-2 text-xs font-semibold text-slate-600">{message}</p> : null}
  </div>;
}
