import "server-only";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createInAppNotification } from "@/features/notifications/service";
import { parseIdentityRetentionDays } from "@/lib/verification-document-policy";
import type { ReviewVerificationInput, SubmitVerificationInput } from "./schemas";
type Result = { ok: true } | { ok: false; error: string };

export async function getVerificationRequestForAccount(userId: string, role: Role) {
  if (role === "PROVIDER") {
    const p = await prisma.provider.findUnique({where:{userId},select:{id:true}});
    if (!p) return null;
    return prisma.verificationRequest.findFirst({where:{providerId:p.id},orderBy:{createdAt:"desc"},select:{id:true,legalName:true,businessType:true,registrationReference:true,websiteUrl:true,explanation:true,status:true,adminNote:true,createdAt:true,documents:{where:{deletedAt:null},orderBy:{createdAt:"desc"},select:{id:true,originalName:true,mimeType:true,sizeBytes:true,scanStatus:true,createdAt:true}}}});
  }
  if (role === "AGENCY_OWNER") {
    const a = await prisma.agency.findFirst({where:{ownerId:userId},select:{id:true}});
    if (!a) return null;
    return prisma.verificationRequest.findFirst({where:{agencyId:a.id},orderBy:{createdAt:"desc"},select:{id:true,legalName:true,businessType:true,registrationReference:true,websiteUrl:true,explanation:true,status:true,adminNote:true,createdAt:true,documents:{where:{deletedAt:null},orderBy:{createdAt:"desc"},select:{id:true,originalName:true,mimeType:true,sizeBytes:true,scanStatus:true,createdAt:true}}}});
  }
  return null;
}

export async function submitVerificationRequest(userId: string, role: Role, input: SubmitVerificationInput): Promise<Result> {
 if (role !== "PROVIDER" && role !== "AGENCY_OWNER") return {ok:false,error:"Only a professional account or agency owner can submit verification."};
 try {
  return await prisma.$transaction(async tx => {
   // Serialize submissions for the same account so two concurrent requests cannot both pass the pending check.
   if (role === "PROVIDER") {
    await tx.$queryRaw`SELECT "id" FROM "Provider" WHERE "userId" = ${userId} FOR UPDATE`;
   } else {
    await tx.$queryRaw`SELECT "id" FROM "Agency" WHERE "ownerId" = ${userId} FOR UPDATE`;
   }
   const provider = role === "PROVIDER" ? await tx.provider.findUnique({where:{userId},select:{id:true,verificationStatus:true}}) : null;
   const agency = role === "AGENCY_OWNER" ? await tx.agency.findFirst({where:{ownerId:userId},select:{id:true,verificationStatus:true}}) : null;
   if ((!provider && role === "PROVIDER") || (!agency && role === "AGENCY_OWNER")) return {ok:false as const,error:"Your professional or agency profile could not be found."};
   const target = provider ?? agency!;
   if (target.verificationStatus === "VERIFIED") return {ok:false as const,error:"This account is already verified."};
   const existing = await tx.verificationRequest.findFirst({where:{status:"PENDING",...(provider?{providerId:provider.id}:{agencyId:agency!.id})},select:{id:true}});
   if (existing) return {ok:false as const,error:"A verification request is already waiting for review."};
   await tx.verificationRequest.create({data:{submittedById:userId,providerId:provider?.id??null,agencyId:agency?.id??null,legalName:input.legalName,businessType:input.businessType,registrationReference:input.registrationReference||null,websiteUrl:input.websiteUrl||null,explanation:input.explanation,status:"PENDING"}});
   if(provider) await tx.provider.update({where:{id:provider.id},data:{verificationStatus:"PENDING"}});
   if(agency) await tx.agency.update({where:{id:agency.id},data:{verificationStatus:"PENDING"}});
   await createInAppNotification(tx,{userId,type:"VERIFICATION_UPDATE",title:"Verification request submitted",body:"Your Climento verification request is waiting for review.",link:role==="PROVIDER"?"/provider":"/agency"});
   await tx.auditLog.create({data:{actorId:userId,action:"verification.submit",entityType:provider?"Provider":"Agency",entityId:target.id,metadata:{requestStatus:"PENDING"}}});
   return {ok:true as const};
  });
 } catch(error) { console.error("[verification] submission failed",error); return {ok:false,error:"We couldn't submit your verification request. Please try again."}; }
}

export async function getPendingVerificationRequests() {
 return prisma.verificationRequest.findMany({where:{status:"PENDING"},orderBy:{createdAt:"asc"},take:100,select:{id:true,legalName:true,businessType:true,registrationReference:true,websiteUrl:true,explanation:true,createdAt:true,provider:{select:{displayName:true,slug:true}},agency:{select:{name:true,slug:true}},submittedBy:{select:{name:true,email:true}},documents:{where:{deletedAt:null},orderBy:{createdAt:"desc"},select:{id:true,originalName:true,mimeType:true,sizeBytes:true,scanStatus:true}}}});
}

export async function reviewVerificationRequest(adminId: string,input:ReviewVerificationInput):Promise<Result>{
 try {
  return await prisma.$transaction(async tx=>{
   // A row lock makes the decision single-writer when two administrators review the same request.
   await tx.$queryRaw`SELECT "id" FROM "VerificationRequest" WHERE "id" = ${input.requestId} FOR UPDATE`;
   const req=await tx.verificationRequest.findUnique({where:{id:input.requestId},select:{id:true,status:true,submittedById:true,providerId:true,agencyId:true,legalName:true}});
   if(!req||req.status!=="PENDING") return {ok:false as const,error:"This request is no longer waiting for review."};
   const approved=input.decision==="APPROVE";
   if (approved) {
    const documents = await tx.verificationDocument.findMany({ where: { verificationRequestId: req.id, deletedAt: null }, select: { scanStatus: true } });
    if (!documents.length || documents.some((document) => document.scanStatus !== "CLEAN")) return { ok:false as const,error:"At least one identity/business document must pass malware scanning before verification can be approved." };
   }
   const retentionDays = parseIdentityRetentionDays(process.env.IDENTITY_DOCUMENT_RETENTION_DAYS);
   const retentionUntil = retentionDays ? new Date(Date.now() + retentionDays * 24 * 60 * 60 * 1000) : null;
   await tx.verificationDocument.updateMany({ where: { verificationRequestId: req.id, deletedAt: null }, data: { retentionUntil } });
   await tx.verificationRequest.update({where:{id:req.id},data:{status:approved?"APPROVED":"REJECTED",adminNote:input.adminNote||null,reviewedById:adminId,reviewedAt:new Date()}});
   if(req.providerId) await tx.provider.update({where:{id:req.providerId},data:{verificationStatus:approved?"VERIFIED":"REJECTED",verifiedAt:approved?new Date():null}});
   if(req.agencyId) await tx.agency.update({where:{id:req.agencyId},data:{verificationStatus:approved?"VERIFIED":"REJECTED",verifiedAt:approved?new Date():null}});
   await createInAppNotification(tx,{userId:req.submittedById,type:"VERIFICATION_UPDATE",title:approved?"Your Climento account is verified":"Verification needs attention",body:approved?"Your verification request has been approved.":("Your verification request was not approved. "+input.adminNote),link:req.providerId?"/provider":"/agency"});
   await tx.auditLog.create({data:{actorId:adminId,action:approved?"verification.approve":"verification.reject",entityType:req.providerId?"Provider":"Agency",entityId:req.providerId??req.agencyId,metadata:{requestId:req.id,legalName:req.legalName,note:input.adminNote||null,evidenceReviewed:input.evidenceReviewed,reviewedAt:new Date().toISOString()}}});
   return {ok:true as const};
  });
 } catch(error){console.error("[verification] moderation failed",error);return {ok:false,error:"We couldn't update this verification request. Please try again."};}
}
