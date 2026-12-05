import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { cloudinaryDestroyParams } from "@/lib/cloudinary-orphan-cleanup";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
function authorized(request: Request) {
 const secret=process.env.CRON_SECRET;const supplied=Buffer.from(request.headers.get("authorization")??"");const expected=Buffer.from(secret?`Bearer ${secret}`:"");
 return Boolean(secret)&&supplied.length===expected.length&&timingSafeEqual(supplied,expected);
}
export async function POST(request:Request) {
 if(!authorized(request))return NextResponse.json({error:"Unauthorized"},{status:401});
 const cloudName=process.env.CLOUDINARY_CLOUD_NAME,apiKey=process.env.CLOUDINARY_API_KEY,apiSecret=process.env.CLOUDINARY_API_SECRET;
 if(!cloudName||!apiKey||!apiSecret)return NextResponse.json({error:"Private storage is not configured."},{status:503});
 const daysRaw=process.env.IDENTITY_DOCUMENT_RETENTION_DAYS;
 if(!daysRaw||!/^\d+$/.test(daysRaw)||Number(daysRaw)<30||Number(daysRaw)>3650)return NextResponse.json({error:"Set IDENTITY_DOCUMENT_RETENTION_DAYS to a reviewed value between 30 and 3650."},{status:503});
 const cutoff=new Date(Date.now());const batch=await prisma.verificationDocument.findMany({where:{deletedAt:null,retentionUntil:{lte:cutoff},verificationRequest:{status:{not:"PENDING"}}},orderBy:{retentionUntil:"asc"},take:50,select:{id:true,storageKey:true,mimeType:true}});
 const auth=`Basic ${Buffer.from(`${apiKey}:${apiSecret}`).toString("base64")}`;let deleted=0,failed=0;
 for(const doc of batch){
  const timestamp=Math.floor(Date.now()/1000);const signed=cloudinaryDestroyParams(doc.storageKey,timestamp,apiSecret);
  const body=new URLSearchParams({public_id:signed.public_id,timestamp:String(signed.timestamp),type:signed.type,signature:signed.signature,api_key:apiKey});
  try{
   const response=await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/${doc.mimeType === "application/pdf" ? "raw" : "image"}/destroy`,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded",Authorization:auth},body,cache:"no-store",signal:AbortSignal.timeout(15000)});
   const result=response.ok?await response.json() as {result?:string}:null;
   if(result?.result==="ok"||result?.result==="not found"){
    await prisma.verificationDocument.update({where:{id:doc.id},data:{deletedAt:new Date(),storageKey:`deleted-${doc.id}`}});
    await prisma.auditLog.create({data:{action:"verification.document_retained_and_deleted",entityType:"VerificationDocument",entityId:doc.id,metadata:{retentionDays:Number(daysRaw),deletedAt:new Date().toISOString()}}});
    deleted++;
   }else failed++;
  }catch{failed++;}
 }
 return NextResponse.json({ok:failed===0,scanned:batch.length,deleted,failed,hasMore:batch.length===50},{status:failed?202:200,headers:{"Cache-Control":"no-store"}});
}
