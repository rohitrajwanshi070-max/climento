import {describe,expect,it} from "vitest";
import {reviewVerificationSchema,submitVerificationSchema} from "@/features/verification/schemas";
describe("professional verification validation",()=>{
 it("accepts a complete business verification request",()=>{expect(submitVerificationSchema.safeParse({legalName:"Creative Studio",businessType:"Photography studio",registrationReference:"Business registration available",websiteUrl:"https://example.com",explanation:"We provide wedding photography and videography with a portfolio of completed events across our district."}).success).toBe(true);});
 it("rejects short explanations and invalid website URLs",()=>{expect(submitVerificationSchema.safeParse({legalName:"Studio",businessType:"Studio",explanation:"Too short",websiteUrl:"not-a-url"}).success).toBe(false);});
 it("requires a reason when rejecting",()=>{expect(reviewVerificationSchema.safeParse({requestId:"req_1",decision:"REJECT",adminNote:"No"}).success).toBe(false);expect(reviewVerificationSchema.safeParse({requestId:"req_1",decision:"REJECT",adminNote:"Please provide clearer business details."}).success).toBe(true);});
 it("requires explicit evidence review confirmation before approval",()=>{
  expect(reviewVerificationSchema.safeParse({requestId:"req_1",decision:"APPROVE"}).success).toBe(false);
  expect(reviewVerificationSchema.safeParse({requestId:"req_1",decision:"APPROVE",evidenceReviewed:"true"}).success).toBe(true);
 });
});
