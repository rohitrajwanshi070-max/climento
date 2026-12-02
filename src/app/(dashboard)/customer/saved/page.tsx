import Link from "next/link";
import { ArrowLeft, Heart } from "lucide-react";
import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { ProviderCard } from "@/components/search/provider-card";
import { getSavedProviders } from "@/features/customer/favourites";
import { requireRole } from "@/lib/auth/guards";

export default async function SavedProfessionalsPage() {
  const { user } = await requireRole(["CUSTOMER"]);
  const providers = await getSavedProviders(user.id);

  return (
    <DashboardHome
      roleLabel="Customer"
      heading="Saved professionals"
      description="Keep your shortlisted photographers, studios and creative professionals together."
      nextStepTitle="Discover more creative talent"
      nextStepDescription="Explore verified professionals across India and save the ones you want to compare."
      showExploreLink
    >
      <section className="mt-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-slate-600">{providers.length} saved {providers.length === 1 ? "professional" : "professionals"}</p>
          <Link href="/customer" className="inline-flex items-center gap-2 text-sm font-semibold text-midnight hover:text-peach-deep"><ArrowLeft className="h-4 w-4" /> Back to dashboard</Link>
        </div>
        {providers.length ? (
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {providers.map((provider) => <li key={provider.id}><ProviderCard provider={provider} canSave isSaved /></li>)}
          </ul>
        ) : (
          <div className="rounded-2xl border border-midnight/10 bg-white px-6 py-12 text-center">
            <Heart className="mx-auto h-9 w-9 text-peach-deep" />
            <h2 className="mt-4 font-display text-xl font-bold text-midnight">No saved professionals yet</h2>
            <p className="mt-2 text-sm text-slate-600">When you find someone you like in the marketplace, use the Save button to add them here.</p>
            <Link href="/explore" className="mt-5 inline-flex min-h-11 items-center rounded-full bg-midnight px-5 text-sm font-bold text-white">Explore professionals</Link>
          </div>
        )}
      </section>
    </DashboardHome>
  );
}
