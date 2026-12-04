import Link from "next/link";
import { BadgeCheck, BriefcaseBusiness, CalendarDays, ImageIcon, Users } from "lucide-react";
import { AgencyProfileForm } from "@/components/dashboard/agency-profile-form";
import { AgencyTeamManager } from "@/components/dashboard/agency-team-manager";
import { BookingTrend } from "@/components/dashboard/booking-trend";
import { RevenueTrend } from "@/components/dashboard/revenue-trend";
import { formatINR, parseRupees } from "@/lib/money";

type AgencyData = NonNullable<Awaited<ReturnType<typeof import("@/features/agencies/queries").getAgencyDashboardData>>>;

function Stat({ label, value, detail, icon: Icon }: { label: string; value: string | number; detail: string; icon: typeof Users }) {
  return <article className="rounded-2xl border border-midnight/10 bg-white p-5 shadow-[0_8px_28px_rgba(16,28,44,0.035)]">
    <div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold text-slate-600">{label}</p><span className="grid h-10 w-10 place-items-center rounded-xl bg-ivory text-midnight"><Icon className="h-5 w-5" aria-hidden="true" /></span></div>
    <p className="mt-4 font-display text-3xl font-extrabold tracking-tight text-midnight">{value}</p><p className="mt-1 text-xs text-slate-500">{detail}</p>
  </article>;
}

export function AgencyDashboardContent({ data }: { data: AgencyData }) {
  const verified = data.verificationStatus === "VERIFIED";
  return <div className="mt-10 space-y-8">
    <section className="rounded-[1.6rem] border border-midnight/10 bg-white p-6 shadow-[0_12px_36px_rgba(16,28,44,0.04)] sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Agency workspace</p><h2 className="mt-2 font-display text-2xl font-extrabold text-midnight">{data.name}</h2><p className="mt-2 text-sm text-slate-600">{data.tagline || "Add a tagline to introduce your creative business."}</p></div>
        <span className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-bold ${verified ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}><BadgeCheck className="h-4 w-4" />{verified ? "Verified agency" : data.verificationStatus === "PENDING" ? "Verification pending" : data.verificationStatus === "REJECTED" ? "Verification needs attention" : "Not verified"}</span>
      </div>
      <div className="mt-5 flex flex-wrap gap-3 border-t border-midnight/10 pt-4 text-sm"><Link className="font-semibold text-midnight underline underline-offset-4" href={`/agencies/${data.slug}`}>View agency page</Link><Link className="font-semibold text-midnight underline underline-offset-4" href="/agency/bookings">Manage bookings</Link><Link className="font-semibold text-midnight underline underline-offset-4" href="/agency/services">Manage services & packages</Link><Link className="font-semibold text-midnight underline underline-offset-4" href="/agency/earnings">Earnings & payouts</Link><Link className="font-semibold text-midnight underline underline-offset-4" href="/agency/availability">Manage availability</Link></div>
    </section>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Agency overview">
      <Stat label="Services" value={data._count.services} detail={`${data.publishedServices} published listings`} icon={BriefcaseBusiness} />
      <Stat label="Portfolio projects" value={data._count.portfolios} detail="Agency creative work" icon={ImageIcon} />
      <Stat label="Bookings" value={data._count.bookings} detail={`${data.pendingBookings} requests awaiting review`} icon={CalendarDays} />
      <Stat label="Team members" value={data._count.members} detail={`${data.pendingInvitations} pending invitations`} icon={Users} />
      <Stat label="Completed in 30 days" value={data.completedLast30Days} detail="Bookings completed in the last 30 days" icon={CalendarDays} />
      <Stat label="Cancelled bookings" value={data.cancelledBookings} detail="Cancellations across agency history" icon={CalendarDays} />
    </section>
    <div className="space-y-6"><BookingTrend points={data.bookingTrend} /><RevenueTrend points={data.revenueTrend} /></div>
    <section className="rounded-[1.6rem] border border-midnight/10 bg-white p-6 sm:p-8">
      <div className="mb-6"><p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Business details</p><h2 className="mt-2 font-display text-2xl font-extrabold text-midnight">Edit agency profile</h2><p className="mt-2 text-sm leading-6 text-slate-600">Keep your public contact details and business introduction up to date.</p></div>
      {data.isOwner ? <AgencyProfileForm profile={{ name: data.name, tagline: data.tagline, description: data.description, websiteUrl: data.websiteUrl, contactEmail: data.contactEmail, contactPhone: data.contactPhone, addressLine: data.addressLine }} /> : <p className="rounded-xl bg-ivory p-4 text-sm text-slate-600">Only the agency owner can currently edit these business details.</p>}
    </section>
    <section className="rounded-[1.6rem] border border-midnight/10 bg-white p-6 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Your people</p><h2 className="mt-2 font-display text-2xl font-extrabold text-midnight">Agency team</h2><p className="mt-2 text-sm text-slate-600">Review the members already linked to this workspace.</p></div><span className="rounded-full bg-ivory px-3 py-2 text-xs font-bold text-slate-600">{data.members.length} shown</span></div>
      {data.members.length ? <div className="mt-6 divide-y divide-midnight/10">{data.members.map((member) => <div key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><p className="font-semibold text-midnight">{member.name}{member.title ? <span className="ml-2 text-xs font-normal text-slate-500">· {member.title}</span> : null}</p><p className="mt-1 text-xs text-slate-500">{member.email}</p></div><div className="flex items-center gap-2"><span className="rounded-full bg-ivory px-3 py-1.5 text-xs font-semibold text-slate-700">{member.role.toLowerCase().replaceAll("_", " ")}</span><span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${member.status === "ACTIVE" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-800"}`}>{member.status.toLowerCase()}</span></div></div>)}</div> : <p className="mt-5 rounded-xl bg-ivory p-4 text-sm text-slate-600">No team members have joined this agency yet.</p>}
      <AgencyTeamManager isOwner={data.isOwner} members={data.members} invitations={data.invitations} />
      <p className="mt-5 rounded-xl bg-ivory p-4 text-xs leading-5 text-slate-600">Invitation links can be copied and shared manually. Automatic invitation emails are not enabled in production yet. Use the booking desk to assign accepted projects to active team members.</p>
    </section>
    {data.startingPrice ? <p className="text-xs text-slate-500">Current starting package price: {formatINR(parseRupees(data.startingPrice))}</p> : null}
  </div>;
}
