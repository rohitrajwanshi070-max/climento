"use client";
import { useActionState, useState } from "react";
import { submitVerificationAction } from "@/features/verification/actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormAlert,SubmitButton,TextField } from "@/components/auth/form-controls";
type RequestData={id:string;documents:{id:string;originalName:string;mimeType:string;sizeBytes:number;scanStatus:"PENDING_SCAN"|"CLEAN"|"INFECTED"|"SCAN_FAILED";createdAt:Date}[];legalName:string;businessType:string;registrationReference:string|null;websiteUrl:string|null;explanation:string;status:string;adminNote:string|null}|null;
export function VerificationRequestForm({latestRequest}:{latestRequest:RequestData}){
 const [state,action]=useActionState(submitVerificationAction,initialFormState);
 const value=(key:"legalName"|"businessType"|"registrationReference"|"websiteUrl"|"explanation")=>state.values?.[key]??latestRequest?.[key]??"";
 const pending=latestRequest?.status==="PENDING",approved=latestRequest?.status==="APPROVED";
 return <section className="rounded-[1.6rem] border border-midnight/10 bg-white p-6 shadow-[0_12px_36px_rgba(16,28,44,0.04)] sm:p-8">
 <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Account verification</p><h2 className="mt-2 font-display text-2xl font-extrabold text-midnight">Get your verified badge</h2>
 <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Share accurate business details for a manual review. Never enter Aadhaar, PAN, bank details, passwords or other sensitive identity numbers here.</p>
 {approved?<div className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">Your account has been verified.</div>:pending?<div className="mt-5"><div className="rounded-xl bg-sky-50 p-4 text-sm text-sky-800">Your request is under review. Upload supporting identity/business documents below. Files remain private and are not visible to other marketplace users.</div><IdentityDocumentUploader requestId={latestRequest.id} documents={latestRequest.documents}/></div>:<>
 {latestRequest?.status==="REJECTED"?<div className="mt-5 rounded-xl bg-rose-50 p-4 text-sm text-rose-800"><strong>Previous request was not approved.</strong> {latestRequest.adminNote||"Please review your details and submit again."}</div>:null}
 <form action={action} className="mt-6 space-y-5">{state.error?<FormAlert tone="error">{state.error}</FormAlert>:null}{state.success?<FormAlert tone="success">{state.success}</FormAlert>:null}
 <div className="grid gap-5 sm:grid-cols-2">
 <TextField label="Legal / registered business name" name="legalName" required maxLength={120} defaultValue={value("legalName")} error={state.fieldErrors?.legalName}/>
 <TextField label="Business type" name="businessType" required maxLength={80} placeholder="Individual photographer, studio, LLP..." defaultValue={value("businessType")} error={state.fieldErrors?.businessType}/>
 <TextField label="Non-sensitive registration reference (optional)" name="registrationReference" maxLength={120} hint="Do not enter Aadhaar, PAN or other government ID numbers." defaultValue={value("registrationReference")} error={state.fieldErrors?.registrationReference}/>
 <TextField label="Website / public portfolio URL (optional)" name="websiteUrl" maxLength={300} placeholder="https://example.com" defaultValue={value("websiteUrl")} error={state.fieldErrors?.websiteUrl}/>
 </div><div><label htmlFor="verification-explanation" className="text-sm font-medium text-midnight">Tell us about your business and work</label><textarea id="verification-explanation" name="explanation" required minLength={40} maxLength={2000} rows={5} defaultValue={value("explanation")} className="mt-1.5 block w-full rounded-lg border border-midnight/20 bg-white px-4 py-3 text-base text-midnight focus:border-midnight focus:outline-none focus:ring-2 focus:ring-peach" placeholder="Describe your services, experience, operating location and public work references." />{state.fieldErrors?.explanation?<p role="alert" className="mt-1 text-sm text-red-700">{state.fieldErrors.explanation}</p>:null}</div>
 <SubmitButton pendingLabel="Submitting request...">Submit verification request</SubmitButton></form></>}
 </section>;
}

function IdentityDocumentUploader({requestId,documents}:{requestId:string;documents:RequestData extends null?never:NonNullable<RequestData>["documents"]}) {
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState("");
 async function upload(file:File) {
  setBusy(true);setMessage("");
  try {
   const signed=await fetch("/api/verification/documents/upload-signature",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({verificationRequestId:requestId,mimeType:file.type,sizeBytes:file.size,fileName:file.name})});
   const signData=await signed.json();if(!signed.ok)throw new Error(signData.error||"Could not prepare private upload.");
   const data=new FormData();data.set("file",file);data.set("api_key",signData.apiKey);data.set("timestamp",String(signData.timestamp));data.set("folder",signData.folder);data.set("public_id",signData.publicId);data.set("overwrite","false");data.set("allowed_formats",signData.allowedFormats);data.set("signature",signData.signature);
   const uploaded=await fetch(signData.uploadUrl,{method:"POST",body:data});const asset=await uploaded.json();if(!uploaded.ok)throw new Error("Private storage rejected this document.");
   const complete=await fetch("/api/verification/documents/complete-upload",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({verificationRequestId:requestId,publicId:asset.public_id,resourceType:asset.resource_type,mimeType:file.type,sizeBytes:file.size,fileName:file.name})});
   const outcome=await complete.json();if(!complete.ok)throw new Error(outcome.error||"Document could not pass malware scanning.");
   setMessage("Document uploaded and malware scan passed. Refreshing status.");window.location.reload();
  } catch(error){setMessage(error instanceof Error?error.message:"Document upload failed.");}
  finally{setBusy(false);}
 }
 return <div className="mt-5 rounded-2xl border border-midnight/10 bg-white p-5"><h3 className="font-bold text-midnight">Private verification documents</h3><p className="mt-1 text-xs leading-5 text-slate-500">PDF, JPG or PNG · maximum 10 MB each · five files / 30 MB per request. Documents are quarantined until a malware scan returns clean.</p>
  <label className="mt-4 inline-flex cursor-pointer items-center rounded-full bg-midnight px-5 py-3 text-xs font-bold text-white">{busy?"Scanning document…":"Upload identity / business document"}<input type="file" className="sr-only" accept="application/pdf,image/jpeg,image/png" disabled={busy} onChange={event=>{const file=event.currentTarget.files?.[0];if(file)void upload(file);event.currentTarget.value="";}}/></label>
  {message?<p role="status" className="mt-3 text-sm text-slate-700">{message}</p>:null}
  {documents.length?<ul className="mt-4 space-y-2">{documents.map(doc=><li key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"><span className="max-w-[65%] truncate font-semibold text-midnight">{doc.originalName}</span><span className={doc.scanStatus==="CLEAN"?"font-bold text-emerald-700":doc.scanStatus==="INFECTED"?"font-bold text-rose-700":"font-bold text-amber-700"}>{doc.scanStatus.replace("_"," ")}</span></li>)}</ul>:null}
 </div>;
}
