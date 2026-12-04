import { z } from "zod";

export const submitReviewSchema = z.object({
  bookingId: z.string().trim().min(1).max(64),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(100).optional().default(""),
  body: z.string().trim().min(20, "Please write at least 20 characters.").max(3000),
});
export const moderateReviewSchema = z.object({
  reviewId: z.string().trim().min(1).max(64),
  decision: z.enum(["PUBLISH", "REJECT"]),
  moderationNote: z.string().trim().max(500).optional().default(""),
}).superRefine((value, context) => {
  if (value.decision === "REJECT" && value.moderationNote.trim().length < 10) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["moderationNote"],
      message: "Add a clear moderation reason of at least 10 characters before rejecting a review.",
    });
  }
});
export type SubmitReviewInput = z.infer<typeof submitReviewSchema>;
export type ModerateReviewInput = z.infer<typeof moderateReviewSchema>;
