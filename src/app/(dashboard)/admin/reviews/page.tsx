import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { ReviewModerationList } from "@/components/dashboard/review-moderation-list";
import { getPendingReviews } from "@/features/reviews/service";
import { requireRole } from "@/lib/auth/guards";

export default async function AdminReviewsPage() {
  await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const reviews = await getPendingReviews();
  return (
    <DashboardHome roleLabel="Administrator" heading="Review moderation" description="Check customer feedback from completed bookings before it appears on public professional profiles." nextStepTitle="Review queue" nextStepDescription={`${reviews.length} review(s) are waiting for a decision.`}>
      <ReviewModerationList reviews={reviews} />
    </DashboardHome>
  );
}
