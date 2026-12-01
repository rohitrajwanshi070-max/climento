import { describe, expect, it } from "vitest";
import { moderateReviewSchema, submitReviewSchema } from "@/features/reviews/schemas";

describe("booking review validation", () => {
  it("accepts a valid five-star review", () => {
    expect(submitReviewSchema.safeParse({ bookingId: "booking_1", rating: "5", title: "Wonderful work", body: "The professional was punctual, creative and delivered excellent photographs." }).success).toBe(true);
  });
  it("rejects invalid ratings and too-short review text", () => {
    expect(submitReviewSchema.safeParse({ bookingId: "booking_1", rating: "6", body: "This review is long enough to pass the minimum." }).success).toBe(false);
    expect(submitReviewSchema.safeParse({ bookingId: "booking_1", rating: "4", body: "Too short" }).success).toBe(false);
  });
  it("accepts only supported moderation decisions", () => {
    expect(moderateReviewSchema.safeParse({ reviewId: "review_1", decision: "PUBLISH" }).success).toBe(true);
    expect(moderateReviewSchema.safeParse({ reviewId: "review_1", decision: "DELETE" }).success).toBe(false);
  });
});
