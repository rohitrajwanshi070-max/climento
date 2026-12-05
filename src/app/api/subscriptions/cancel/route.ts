import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { isSameOriginRequest } from "@/lib/security/origin";
import { readJsonBody } from "@/lib/security/request-body";
import { cancelAccountSubscription } from "@/features/payments/subscription-service";
export const runtime = "nodejs";
export async function POST(request: Request) {
 if(!isSameOriginRequest(request))return NextResponse.json({error:"Cross-origin request rejected."},{status:403});
 try{
  const {user}=await assertSession(["PROVIDER","AGENCY_OWNER"]);
  await enforceSharedRateLimit("account",user.id);
  const body=await readJsonBody(request,1024) as {subscriptionId?:unknown}|null;
  if(!body||typeof body.subscriptionId!=="string"||body.subscriptionId.length>64)return NextResponse.json({error:"Invalid subscription reference."},{status:400});
  const result=await cancelAccountSubscription(user.id,user.role,body.subscriptionId);
  if(!result.ok)return NextResponse.json({error:result.error},{status:409,headers:{"Cache-Control":"no-store"}});
  return NextResponse.json(result.data,{headers:{"Cache-Control":"no-store"}});
 }catch(error){const limited=error instanceof RateLimitedError;return NextResponse.json({error:limited?"Too many subscription changes. Please wait.":"Please sign in and try again."},{status:limited?429:401,headers:{"Cache-Control":"no-store"}});}
}
