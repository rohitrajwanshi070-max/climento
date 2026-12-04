"use server";
import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { formDataToObject,zodFieldErrors,type FormState } from "@/features/auth/form-state";
import { reviewVerificationSchema,submitVerificationSchema } from "./schemas";
import { reviewVerificationRequest,submitVerificationRequest } from "./service";
async function limited(id:string):Promise<FormState|null>{try{await enforceSharedRateLimit("account",id);return null;}catch(e){if(e instanceof RateLimitedError)return{error:"Too many verification updates. Please wait and try again."};console.error("[shared-rate-limit] Verification mutation blocked");return{error:"This action is temporarily unavailable. Please try again shortly."};}}
export async function submitVerificationAction(_s:FormState,fd:FormData):Promise<FormState>{
 const {user}=await requireRole(["PROVIDER","AGENCY_OWNER"]);const blocked=await limited(user.id);if(blocked)return blocked;
 const parsed=submitVerificationSchema.safeParse(formDataToObject(fd));if(!parsed.success)return{fieldErrors:zodFieldErrors(parsed.error)};
 const result=await submitVerificationRequest(user.id,user.role,parsed.data);if(!result.ok)return{error:result.error};
 revalidatePath("/provider");revalidatePath("/agency");revalidatePath("/admin/verification");return{success:"Your verification request has been submitted for review."};
}
export async function reviewVerificationAction(_s:FormState,fd:FormData):Promise<FormState>{
 const {user}=await requireRole(["ADMIN","SUPER_ADMIN"]);const blocked=await limited(user.id);if(blocked)return blocked;
 const parsed=reviewVerificationSchema.safeParse(formDataToObject(fd));if(!parsed.success)return{fieldErrors:zodFieldErrors(parsed.error)};
 const result=await reviewVerificationRequest(user.id,parsed.data);if(!result.ok)return{error:result.error};
 revalidatePath("/admin/verification");revalidatePath("/provider");revalidatePath("/agency");return{success:parsed.data.decision==="APPROVE"?"Verification approved.":"Verification rejected."};
}
