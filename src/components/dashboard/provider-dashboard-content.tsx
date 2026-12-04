import Link from "next/link";
import { BadgeCheck, BriefcaseBusiness, CalendarDays, Clock3, ImageIcon, IndianRupee, ShieldCheck, Sparkles } from "lucide-react";
import { formatINR, parseRupees } from "@/lib/money";
import type { ProviderDashboardData } from "@/features/providers/queries";
import { ProviderProfileForm } from "@/components/dashboard/provider-profile-form";
import { BookingTrend } from "@/components/dashboard/booking-trend";
import { RevenueTrend } from "@/components/dashboard/revenue-trend";

const verificationCopy: Record<ProviderDashboardData["verificationStatus"], { label: string; detail: string; className: string }> = {
  UNVERIFIED: { label: "Not submitted", detail: "Complete your profile and prepare your verification documents.", className: "bg-amber-50 text-amber-800" },
  PENDING: { label: "Under review", detail: "Your submitted details are waiting for the Climento team to review.", className: "bg-sky-50 text-sky-700" },
  VERIFIED: { label: "Verified", detail: "Your professional account has been verified.", className: "bg-emerald-50 text-emerald-700" },
  REJECTED: { label: "Action required", detail: "Please review the verification decision and update your details.", className: "bg-rose-50 text-rose-700" },
};

function StatCard({ label, value, detail, icon: Icon }: {
  label: string;
  value: number | string;
  detail: string;
  icon: typeof BriefcaseBusiness;
}) {
  return (
    <article className="rounded-2xl border border-midnight/10 bg-white p-5 shadow-[0_8px_28px_rgba(16,28,44,0.035)]">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-semibold text-slate-600">{label}</p>
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-ivory text-midnight">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-4 font-display text-3xl font-extrabold tracking-tight text-midnight">{value}</p>
      <p className="mt-1 text-xs text-slate-500">{detail}</p>
    </article>
  );
}

export function ProviderDashboardContent({ data }: { data: ProviderDashboardData }) {
  const verification = verificationCopy[data.verificationStatus];

  if (!data.profileExists) {
    return (
      <section className="mt-10 max-w-3xl rounded-[1.6rem] border border-amber-200 bg-amber-50 p-6 sm:p-8">
        <h2 className="font-display text-xl font-extrabold text-midnight">Professional profile not found</h2>
        <p className="mt-2 text-sm leading-6 text-slate-700">
          Your login is active, but Climento could not find a professional profile linked to this account. Please contact support so the account can be checked.
        </p>
      </section>
    );
  }

  return (
    <div className="mt-10 space-y-8">
      <section className="rounded-[1.6rem] border border-midnight/10 bg-white p-6 shadow-[0_12px_36px_rgba(16,28,44,0.04)] sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Professional profile</p>
            <h2 className="mt-2 font-display text-2xl font-extrabold text-midnight">{data.displayName}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{data.headline || "Add a professional headline to introduce your creative services."}</p>
            <p className="mt-3 text-xs text-slate-500">{data.experienceYears} years of experience</p>
          </div>
          <span className={`inline-flex w-fit shrink-0 items-center gap-2 rounded-full px-3 py-2 text-xs font-bold ${verification.className}`}>
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            {verification.label}
          </span>
        </div>
        <p className="mt-5 border-t border-midnight/10 pt-4 text-sm leading-6 text-slate-600">{verification.detail}</p>
      </section>

      <div className="flex flex-wrap gap-3"><Link href="/provider/bookings" className="inline-flex h-11 items-center justify-center rounded-full bg-midnight px-6 text-sm font-semibold text-white transition hover:bg-midnight-raised">Booking requests ({data.pendingBookingRequests})</Link><Link href="/provider/earnings" className="inline-flex h-11 items-center justify-center rounded-full border border-midnight/20 px-6 text-sm font-semibold text-midnight transition hover:bg-ivory">Earnings & payouts</Link><Link href="/provider/availability" className="inline-flex h-11 items-center justify-center rounded-full border border-midnight/20 px-6 text-sm font-semibold text-midnight transition hover:bg-ivory">Availability calendar</Link><Link href="/provider/services" className="inline-flex h-11 items-center justify-center rounded-full bg-midnight px-6 text-sm font-semibold text-white transition hover:bg-midnight-raised">Manage services & packages</Link><Link href="/provider/portfolio" className="inline-flex h-11 items-center justify-center rounded-full border border-midnight/20 px-6 text-sm font-semibold text-midnight transition hover:bg-ivory">Manage portfolio</Link></div>

      <BookingTrend points={data.bookingTrend} />

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Professional account overview">
        <StatCard label="Total services" value={data.totalServices} detail={`${data.publishedServices} published · ${data.draftServices} drafts`} icon={BriefcaseBusiness} />
        <StatCard label="Portfolio projects" value={data.portfolioItems} detail="Creative work saved to your profile" icon={ImageIcon} />
        <StatCard label="Upcoming bookings" value={data.upcomingBookings} detail="Requests and active future events" icon={CalendarDays} />
        <StatCard label="Awaiting your response" value={data.pendingBookingRequests} detail="New customer requests to review" icon={CalendarDays} />
        <StatCard label="Available time slots" value={data.availableSlots} detail="Future availability entries" icon={Clock3} />
        <StatCard label="Experience" value={`${data.experienceYears} yrs`} detail="Years in your creative profession" icon={BadgeCheck} />
        <StatCard label="Completed in 30 days" value={data.completedLast30Days} detail="Bookings updated to completed in the last 30 days" icon={CalendarDays} />
        <StatCard label="Cancelled bookings" value={data.cancelledBookings} detail="Cancellations across your booking history" icon={Clock3} />
        <StatCard label="Starting price" value={data.startingPrice ? formatINR(parseRupees(data.startingPrice)) : "Not set"} detail="Based on your active service packages" icon={IndianRupee} />
      </section>

      <div className="space-y-6"><BookingTrend points={data.bookingTrend} /><RevenueTrend points={data.revenueTrend} /></div>

      <section id="professional-profile" className="scroll-mt-8 rounded-[1.6rem] border border-midnight/10 bg-white p-6 shadow-[0_12px_36px_rgba(16,28,44,0.04)] sm:p-8">
        <div className="mb-6 max-w-2xl">
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Profile settings</p>
          <h2 className="mt-2 font-display text-2xl font-extrabold text-midnight">Edit your professional profile</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">These details help customers understand your creative work and contact your business. Changes are saved to your Climento account.</p>
        </div>
        <ProviderProfileForm profile={{
          displayName: data.displayName,
          headline: data.headline,
          bio: data.bio,
          experienceYears: data.experienceYears,
          websiteUrl: data.websiteUrl,
          contactPhone: data.contactPhone,
        }} />
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-[1.6rem] bg-midnight p-6 text-white shadow-[0_12px_36px_rgba(16,28,44,0.10)] sm:p-8">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/10 text-peach">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </span>
          <h2 className="mt-5 font-display text-xl font-extrabold">Build a profile customers remember.</h2>
          <p className="mt-2 max-w-xl text-sm leading-6 text-white/70">
            A complete profile, strong portfolio and clear service packages will help customers understand your work.
          </p>
          <p className="mt-5 text-xs font-semibold text-white/60">Your professional profile can now be updated directly from this dashboard.</p>
        </div>

        <div className="rounded-[1.6rem] border border-midnight/10 bg-white p-6 sm:p-8">
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Next steps</p>
          <h2 className="mt-2 font-display text-xl font-extrabold text-midnight">Prepare your professional account</h2>
          <ul className="mt-5 space-y-3 text-sm leading-6 text-slate-600">
            <li className="flex gap-3"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-peach-deep" />Add your professional headline and introduction.</li>
            <li className="flex gap-3"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-peach-deep" />Prepare high-quality portfolio photos and videos.</li>
            <li className="flex gap-3"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-peach-deep" />Decide your services, packages and starting prices.</li>
            <li className="flex gap-3"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-peach-deep" />Keep your service locations and calendar ready.</li>
          </ul>
          <div className="mt-6 rounded-xl bg-ivory p-4 text-xs leading-5 text-slate-600">
            Keep your profile accurate and your portfolio focused on your best work. Your booking inbox is ready. Review every new request and respond promptly.
          </div>
        </div>
      </section>
    </div>
  );
}
