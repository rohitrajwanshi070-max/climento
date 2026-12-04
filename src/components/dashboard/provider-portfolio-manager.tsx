"use client";

import Image from "next/image";
import { useState, useTransition, useActionState, useRef } from "react";
import { createPortfolioAction, updatePortfolioAction, deletePortfolioAction, togglePortfolioPublishedAction } from "@/features/providers/portfolio-actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormAlert, SubmitButton, TextField } from "@/components/auth/form-controls";

type Asset = { id: string; type: "IMAGE" | "VIDEO" | "DOCUMENT"; publicUrl: string | null; thumbnailKey: string | null; altText: string | null; caption: string | null; sizeBytes: number };
type Project = { id: string; title: string; slug: string; description: string | null; eventDate: string | null; isPublished: boolean; createdAt: string; assets: Asset[] };

function ProjectCreator() {
  const [state, action] = useActionState(createPortfolioAction, initialFormState);
  return <form action={action} className="rounded-2xl border border-midnight/10 bg-white p-5 sm:p-6">
    <h2 className="font-display text-xl font-extrabold text-midnight">Create a portfolio project</h2>
    <p className="mt-1 text-sm text-slate-600">Start with a wedding, event, photoshoot or film project. You can add media next.</p>
    {state.error ? <div className="mt-4"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
    {state.success ? <div className="mt-4"><FormAlert tone="success">{state.success}</FormAlert></div> : null}
    <div className="mt-5 grid gap-4 sm:grid-cols-2">
      <TextField label="Project title" name="title" required maxLength={100} placeholder="e.g. Aditi & Rahul Wedding" error={state.fieldErrors?.title}/>
      <TextField label="Event date" name="eventDate" type="text" placeholder="YYYY-MM-DD" error={state.fieldErrors?.eventDate}/>
      <div className="sm:col-span-2">
        <label htmlFor="project-description" className="text-sm font-medium text-midnight">Project description</label>
        <textarea id="project-description" name="description" rows={3} maxLength={2000} placeholder="Describe the event, your creative approach and the work delivered." className="mt-1.5 block w-full rounded-lg border border-midnight/20 bg-white px-4 py-3 text-sm text-midnight focus:outline-none focus:ring-2 focus:ring-peach"/>
        {state.fieldErrors?.description ? <p className="mt-1 text-sm text-red-700">{state.fieldErrors.description}</p> : null}
      </div>
    </div>
    <div className="mt-5 max-w-xs"><SubmitButton pendingLabel="Creating project...">Create project</SubmitButton></div>
  </form>;
}

function EditProject({ project }: { project: Project }) {
  const [state, action] = useActionState(updatePortfolioAction, initialFormState);
  return <details className="mt-4 border-t border-midnight/10 pt-4">
    <summary className="cursor-pointer text-sm font-semibold text-midnight">Edit project details</summary>
    <form action={action} className="mt-4 space-y-4">
      <input type="hidden" name="id" value={project.id}/>
      {state.error ? <FormAlert tone="error">{state.error}</FormAlert> : null}
      {state.success ? <FormAlert tone="success">{state.success}</FormAlert> : null}
      <TextField label="Project title" name="title" required defaultValue={project.title} error={state.fieldErrors?.title}/>
      <TextField label="Event date (YYYY-MM-DD)" name="eventDate" defaultValue={project.eventDate?.slice(0,10) ?? ""} error={state.fieldErrors?.eventDate}/>
      <label className="block text-sm font-medium text-midnight" htmlFor={`desc-${project.id}`}>Description</label>
      <textarea id={`desc-${project.id}`} name="description" rows={3} defaultValue={project.description ?? ""} className="block w-full rounded-lg border border-midnight/20 px-4 py-3 text-sm"/>
      <div className="max-w-xs"><SubmitButton>Save changes</SubmitButton></div>
    </form>
  </details>;
}

export function ProviderPortfolioManager({ projects }: { projects: Project[] }) {
  const [busy, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [uploadMessage, setUploadMessage] = useState("");
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  async function uploadFiles(projectId: string, files: FileList | null) {
    if (!files?.length) return;
    setUploadingId(projectId); setUploadMessage("");
    try {
      for (const file of Array.from(files)) {
        const kind = file.type.startsWith("image/") ? "image" : file.type.startsWith("video/") ? "video" : "";
        if (!kind) throw new Error("Only image and video files are supported.");
        const max = kind === "image" ? 15 * 1024 * 1024 : 100 * 1024 * 1024;
        if (file.size > max) throw new Error(kind === "image" ? "Each photo must be 15 MB or smaller." : "Each video must be 100 MB or smaller.");
        const signed = await fetch("/api/provider/portfolio/upload-signature", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ portfolioId: projectId, resourceType: kind }) });
        const signature = await signed.json();
        if (!signed.ok) throw new Error(signature.error || "Could not prepare secure upload.");
        const body = new FormData();
        body.append("file", file); body.append("api_key", signature.apiKey); body.append("timestamp", String(signature.timestamp));
        body.append("folder", signature.folder); body.append("public_id", signature.publicId); body.append("allowed_formats", signature.allowedFormats); body.append("signature", signature.signature);
        const uploaded = await fetch(`https://api.cloudinary.com/v1_1/${signature.cloudName}/${kind}/upload`, { method: "POST", body });
        const result = await uploaded.json();
        if (!uploaded.ok) throw new Error(result.error?.message || "Media upload failed.");
        const saved = await fetch("/api/provider/portfolio/complete-upload", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ portfolioId: projectId, publicId: result.public_id, resourceType: result.resource_type }) });
        const savedResult = await saved.json();
        if (!saved.ok) throw new Error(savedResult.error || "Upload completed but could not be saved to the portfolio.");
      }
      setUploadMessage("Your media has been uploaded. Refresh this page to see the latest portfolio.");
      window.location.reload();
    } catch (error) {
      setUploadMessage(error instanceof Error ? error.message : "Upload failed. Please try again.");
    } finally { setUploadingId(null); }
  }

  function runAction(formData: FormData, action: (data: FormData) => Promise<void>, success: string) {
    setMessage("");
    startTransition(async () => {
      try { await action(formData); setMessage(success); window.location.reload(); }
      catch (error) { setMessage(error instanceof Error ? error.message : "Something went wrong."); }
    });
  }

  return <div className="space-y-7">
    <ProjectCreator/>
    {message ? <FormAlert tone="error">{message}</FormAlert> : null}
    {uploadMessage ? <FormAlert tone={uploadMessage.includes("uploaded") ? "success" : "error"}>{uploadMessage}</FormAlert> : null}
    <div>
      <div className="mb-4 flex items-end justify-between gap-3"><div><h2 className="font-display text-2xl font-extrabold text-midnight">Your projects</h2><p className="mt-1 text-sm text-slate-600">{projects.length} portfolio projects</p></div></div>
      {projects.length === 0 ? <div className="rounded-2xl border border-dashed border-midnight/20 bg-white px-6 py-12 text-center"><p className="font-semibold text-midnight">Your portfolio is waiting for its first story.</p><p className="mt-2 text-sm text-slate-600">Create a project above, then upload your best photos and videos.</p></div> :
      <div className="grid gap-5 lg:grid-cols-2">
        {projects.map((project) => <article key={project.id} className="overflow-hidden rounded-2xl border border-midnight/10 bg-white p-5 shadow-sm">
          <div className="flex items-start justify-between gap-3"><div><h3 className="font-display text-lg font-bold text-midnight">{project.title}</h3><p className="mt-1 text-xs text-slate-500">{project.eventDate ? new Date(project.eventDate).toLocaleDateString("en-IN") : "Date not added"} · {project.assets.length} media files</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold ${project.isPublished ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{project.isPublished ? "Published" : "Draft"}</span></div>
          {project.description ? <p className="mt-3 line-clamp-3 text-sm leading-6 text-slate-600">{project.description}</p> : null}
          {project.assets.length ? <div className="mt-4 grid grid-cols-3 gap-2">{project.assets.slice(0,6).map((asset) => <div key={asset.id} className="relative aspect-square overflow-hidden rounded-lg bg-ivory">{asset.publicUrl && asset.type === "IMAGE" ? <Image src={asset.publicUrl} alt={asset.altText || project.title} fill sizes="(max-width: 1024px) 33vw, 160px" className="object-cover" unoptimized/> : <div className="grid h-full place-items-center text-xs font-semibold text-slate-600">{asset.type}</div>}</div>)}</div> : <div className="mt-4 rounded-xl bg-ivory px-4 py-5 text-center text-xs text-slate-600">No photos or videos uploaded yet</div>}
          <div className="mt-4 flex flex-wrap gap-2">
            <input ref={(node) => { fileRefs.current[project.id] = node; }} type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm" multiple className="sr-only" onChange={(event) => void uploadFiles(project.id, event.target.files)}/>
            <button type="button" onClick={() => fileRefs.current[project.id]?.click()} disabled={uploadingId === project.id} className="rounded-full bg-midnight px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">{uploadingId === project.id ? "Uploading..." : "Upload photos / videos"}</button>
            <form action={(fd) => runAction(fd, togglePortfolioPublishedAction, project.isPublished ? "Project unpublished." : "Project published.")}><input type="hidden" name="id" value={project.id}/><input type="hidden" name="publish" value={String(!project.isPublished)}/><button disabled={busy} className="rounded-full border border-midnight/20 px-4 py-2 text-xs font-semibold text-midnight disabled:opacity-50">{project.isPublished ? "Unpublish" : "Publish"}</button></form>
            <form action={(fd) => runAction(fd, deletePortfolioAction, "Project deleted.")}><input type="hidden" name="id" value={project.id}/><button disabled={busy} className="rounded-full border border-red-200 px-4 py-2 text-xs font-semibold text-red-700 disabled:opacity-50">Delete</button></form>
          </div>
          <EditProject project={project}/>
        </article>)}
      </div>}
    </div>
  </div>;
}
