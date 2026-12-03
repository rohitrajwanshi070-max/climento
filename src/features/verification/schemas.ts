import { z } from "zod";
const optionalUrl = z.preprocess((v) => typeof v === "string" && v.trim() === "" ? null : v, z.string().trim().url("Enter a valid URL").max(300).nullable().optional());
export const submitVerificationSchema = z.object({
 legalName: z.string().trim().min(2).max(120),
 businessType: z.string().trim().min(2).max(80),
 registrationReference: z.string().trim().max(120).optional().default(""),
 websiteUrl: optionalUrl,
 explanation: z.string().trim().min(40, "Please provide at least 40 characters of supporting details.").max(2000),
});
export const reviewVerificationSchema = z.object({
 requestId: z.string().trim().min(1).max(64),
 decision: z.enum(["APPROVE", "REJECT"]),
 adminNote: z.string().trim().max(1000).optional().default(""),
 evidenceReviewed: z.preprocess((value) => value === "true", z.boolean()).default(false),
}).superRefine((v, ctx) => {
 if (v.decision === "REJECT" && v.adminNote.length < 10) ctx.addIssue({code:"custom",path:["adminNote"],message:"Add a rejection reason of at least 10 characters."});
 if (v.decision === "APPROVE" && !v.evidenceReviewed) ctx.addIssue({code:"custom",path:["evidenceReviewed"],message:"Confirm that the submitted business evidence was reviewed before approval."});
});
export type SubmitVerificationInput = z.infer<typeof submitVerificationSchema>;
export type ReviewVerificationInput = z.infer<typeof reviewVerificationSchema>;
