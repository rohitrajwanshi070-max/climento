import "server-only";

import { prisma } from "@/lib/prisma";
import { createInAppNotification } from "@/features/notifications/service";
import type { ModerateReviewInput, SubmitReviewInput } from "./schemas";

type Result = { ok: true } | { ok: false; error: string };

export async function submitBookingReview(userId: string, input: SubmitReviewInput): Promise<Result> {
  try {
    return await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findFirst({
        where: { id: input.bookingId, customer: { userId }, status: "COMPLETED" },
        select: {
          id: true,
          providerId: true,
          agencyId: true,
          provider: { select: { userId: true, displayName: true } },
          agency: { select: { ownerId: true, name: true } },
        },
      });
      if (!booking || (!booking.providerId && !booking.agencyId)) {
        return { ok: false as const, error: "Only a completed booking can be reviewed." };
      }
      const existing = await tx.review.findUnique({ where: { bookingId: booking.id }, select: { id: true } });
      if (existing) return { ok: false as const, error: "A review has already been submitted for this booking." };
      await tx.review.create({
        data: {
          bookingId: booking.id,
          customerId: (await tx.customer.findUniqueOrThrow({ where: { userId }, select: { id: true } })).id,
          providerId: booking.providerId,
          agencyId: booking.agencyId,
          rating: input.rating,
          title: input.title || null,
          body: input.body,
          status: "PENDING",
        },
      });
      const ownerId = booking.provider?.userId ?? booking.agency?.ownerId;
      if (ownerId) {
        await createInAppNotification(tx, {
          userId: ownerId, type: "REVIEW_RECEIVED", title: "A customer submitted a review",
          body: "A review has been submitted for a completed booking and is awaiting moderation.",
          link: booking.provider ? "/provider" : "/agency",
        });
      }
      return { ok: true as const };
    });
  } catch (error) {
    console.error("[reviews] submission failed", error);
    return { ok: false, error: "We couldn't submit your review. Please try again." };
  }
}

export async function getPendingReviews() {
  return prisma.review.findMany({
    where: { status: "PENDING" },
    orderBy: { createdAt: "asc" },
    take: 100,
    select: {
      id: true, rating: true, title: true, body: true, createdAt: true,
      customer: { select: { user: { select: { name: true, email: true } } } },
      booking: { select: { reference: true, service: { select: { title: true } } } },
      provider: { select: { displayName: true } },
      agency: { select: { name: true } },
    },
  });
}

export async function moderateBookingReview(adminId: string, input: ModerateReviewInput): Promise<Result> {
  try {
    return await prisma.$transaction(async (tx) => {
      const review = await tx.review.findUnique({
        where: { id: input.reviewId },
        select: { id: true, status: true, customer: { select: { userId: true } }, providerId: true, agencyId: true },
      });
      if (!review || review.status !== "PENDING") return { ok: false as const, error: "This review is no longer awaiting moderation." };
      const published = input.decision === "PUBLISH";
      await tx.review.update({
        where: { id: review.id },
        data: {
          status: published ? "PUBLISHED" : "REJECTED",
          publishedAt: published ? new Date() : null,
          moderatedById: adminId,
          moderationNote: input.moderationNote || null,
        },
      });
      if (published && review.providerId) {
        const aggregate = await tx.review.aggregate({ where: { providerId: review.providerId, status: "PUBLISHED" }, _avg: { rating: true }, _count: { _all: true } });
        await tx.provider.update({ where: { id: review.providerId }, data: { ratingAvg: aggregate._avg.rating ?? 0, ratingCount: aggregate._count._all } });
      }
      if (published && review.agencyId) {
        const aggregate = await tx.review.aggregate({ where: { agencyId: review.agencyId, status: "PUBLISHED" }, _avg: { rating: true }, _count: { _all: true } });
        await tx.agency.update({ where: { id: review.agencyId }, data: { ratingAvg: aggregate._avg.rating ?? 0, ratingCount: aggregate._count._all } });
      }
      await createInAppNotification(tx, {
        userId: review.customer.userId, type: "REVIEW_RECEIVED",
        title: published ? "Your review is now published" : "Your review was not published",
        body: published ? "Thank you for sharing your experience on Climento." : "Your review did not meet our publishing guidelines. You can contact support if you need help.",
        link: "/customer",
      });
      return { ok: true as const };
    });
  } catch (error) {
    console.error("[reviews] moderation failed", error);
    return { ok: false, error: "We couldn't update this review. Please try again." };
  }
}
