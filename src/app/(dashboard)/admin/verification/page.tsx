import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { AdminVerificationQueue } from "@/components/dashboard/admin-verification-queue";
import { getPendingVerificationRequests } from "@/features/verification/service";
import { requireRole } from "@/lib/auth/guards";
export default async function AdminVerificationPage(){
 const {user}=await requireRole(["ADMIN","SUPER_ADMIN"]);const requests=await getPendingVerificationRequests();
 return <DashboardHome roleLabel={user.role==="SUPER_ADMIN"?"Super admin":"Administrator"} heading="Professional verification" description="Review business details submitted by individual professionals and creative agencies." nextStepTitle="Verification queue" nextStepDescription={requests.length+" request(s) are waiting for review."}><AdminVerificationQueue requests={requests}/></DashboardHome>;
}
