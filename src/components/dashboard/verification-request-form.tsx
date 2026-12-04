"use client";
import { useActionState } from "react";
import { submitVerificationAction } from "@/features/verification/actions";
import { initialFormState } from "@/features/auth/form-state";
import { FormAlert,SubmitButton,TextField } from "@/components/auth/form-controls";
type RequestData={legalName:string;businessType:string;registrationReference:string|null;websiteUrl:string|null;explanation:string;status:string;adminNote:string|null}|null;
export function VerificationRequestForm({latestRequest}:{latestRequest:RequestData}){
 const [state,action]=useActionState(submitVerificationAction,initialFormState);
 const value=(key:"legalName"|"businessType"|"registrationReference"|"websiteUrl"|"explanation")=>state.values?.[key]??latestRequest?.[key]??"";
 const pending=latestRequest?.status==="PENDING",approved=latestRequest?.status==="APPROVED";
 return <section className="rounded-[1.6rem] border border-midnight/10 bg-white p-6 shadow-[0_12px_36px_rgba(16,28,44,0.04)] sm:p-8">
 <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Account verification</p><h2 className="mt-2 font-display text-2xl font-extrabold text-midnight">Get your verified badge</h2>
 <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Share accurate business details for a manual review. Never enter Aadhaar, PAN, bank details, passwords or other sensitive identity numbers here.</p>
 {approved?<div className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">Your account has been verified.</div>:pending?<div className="mt-5 rounded-xl bg-sky-50 p-4 text-sm text-sky-800">Your request is under review. You will receive an in-app notification after a decision.</div>:<>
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
