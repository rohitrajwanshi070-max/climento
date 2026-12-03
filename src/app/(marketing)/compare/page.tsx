import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, BadgeCheck, Scale, Star } from "lucide-react";
import { Container } from "@/components/ui/container";
import { PROVIDER_TYPE_LABELS } from "@/constants/providers";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Compare creative professionals",
  description: "Compare verified Climento photographers, videographers, studios and creative professionals side by side.",
};

type Props = { searchParams: Promise<{ providers?: string }> };
const money = (value: unknown) => value === null || value === undefined ? "Not listed" : new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value));

export default async function ComparePage({ searchParams }: Props) {
  const params = await searchParams;
  const slugs = [...new Set((params.providers ?? "").split(",").map((value) => value.trim().toLowerCase()).filter((value) => /^[a-z0-9-]{2,100}$/.test(value)))].slice(0, 4);
  const providers = slugs.length ? await prisma.provider.findMany({
    where: { slug: { in: slugs }, isActive: true, verificationStatus: "VERIFIED", user: { status: "ACTIVE" } },
    select: {
      id: true, slug: true, displayName: true, headline: true, type: true, experienceYears: true,
      ratingAvg: true, ratingCount: true, startingPrice: true, baseDistrict: { select: { name: true, state: { select: { name: true } } } },
      services: { where: { status: "PUBLISHED" }, select: { id: true, title: true, startingPrice: true }, take: 8 },
      serviceAreas: { select: { district: { select: { name: true } }, city: { select: { name: true } }, state: { select: { name: true } } }, take: 30 },
      portfolios: { where: { isPublished: true }, select: { id: true }, take: 100 },
    },
  }) : [];
  const ordered = slugs.map((slug) => providers.find((provider) => provider.slug === slug)).filter((provider): provider is (typeof providers)[number] => Boolean(provider));

  return <div className="min-h-screen bg-ivory"><section className="bg-midnight-deep py-12 text-white"><Container><Link href="/explore" className="inline-flex items-center gap-2 text-sm font-semibold text-mist hover:text-white"><ArrowLeft className="h-4 w-4" /> Back to marketplace</Link><p className="mt-7 text-xs font-bold uppercase tracking-[0.2em] text-peach">Make a confident choice</p><h1 className="mt-3 flex items-center gap-3 font-display text-4xl font-extrabold"><Scale className="h-9 w-9 text-peach" /> Compare professionals</h1><p className="mt-3 max-w-2xl text-mist">Review verified profiles side by side. Compare ratings, starting prices, experience, services and service coverage before sending a booking request.</p></Container></section>
  <Container className="py-10"><form action="/compare" method="get" className="rounded-2xl border border-midnight/10 bg-white p-5"><label htmlFor="compare-providers" className="block text-sm font-bold text-midnight">Professional profile slugs (up to 4, comma separated)</label><div className="mt-3 flex flex-col gap-3 sm:flex-row"><input id="compare-providers" name="providers" defaultValue={slugs.join(",")} placeholder="e.g. studio-one, photographer-two" className="h-12 min-w-0 flex-1 rounded-xl border border-midnight/15 px-4 text-sm outline-none focus:border-peach-deep focus:ring-2 focus:ring-peach/30" /><button className="h-12 rounded-full bg-midnight px-6 text-sm font-bold text-white hover:bg-midnight-raised" type="submit">Compare profiles</button></div><p className="mt-2 text-xs text-slate-500">Tip: use the Compare link on any professional card to start a comparison, then add other profile slugs here.</p></form>
  {!slugs.length ? <div className="mt-8 rounded-2xl border border-midnight/10 bg-white p-10 text-center"><h2 className="font-display text-xl font-bold text-midnight">Start with a professional</h2><p className="mt-2 text-sm text-slate-600">Open the marketplace and choose Compare on a verified profile card.</p><Link href="/explore" className="mt-5 inline-flex rounded-full bg-midnight px-6 py-3 text-sm font-bold text-white">Explore professionals</Link></div> : !ordered.length ? <p className="mt-8 rounded-xl border border-midnight/10 bg-white p-6 text-sm text-slate-600">No active verified profiles matched those slugs. Check the profile names and try again.</p> : <><div className="mt-7 overflow-x-auto rounded-2xl border border-midnight/10 bg-white"><table className="w-full min-w-[680px] border-collapse text-left text-sm"><thead><tr><th className="w-48 bg-midnight/5 p-4 text-xs uppercase tracking-wider text-slate-500">Compare</th>{ordered.map((p) => <th key={p.id} className="min-w-52 border-l border-midnight/10 p-4 align-top"><Link href={`/providers/${p.slug}`} className="font-display text-lg font-extrabold text-midnight hover:underline">{p.displayName}</Link><p className="mt-1 text-xs font-medium text-slate-500">{PROVIDER_TYPE_LABELS[p.type]}</p><p className="mt-3 inline-flex items-center gap-1 text-sm font-bold text-midnight"><BadgeCheck className="h-4 w-4 text-emerald-600" /> Verified</p></th>)}</tr></thead><tbody>
  {[
    ["Rating", (p: typeof ordered[number]) => <span className="inline-flex items-center gap-1"><Star className="h-4 w-4 fill-peach-deep text-peach-deep" />{p.ratingCount ? `${Number(p.ratingAvg).toFixed(1)} / 5 (${p.ratingCount})` : "New profile"}</span>],
    ["Starting price", (p: typeof ordered[number]) => money(p.startingPrice)],
    ["Experience", (p: typeof ordered[number]) => `${p.experienceYears} years`],
    ["Base location", (p: typeof ordered[number]) => p.baseDistrict ? `${p.baseDistrict.name}, ${p.baseDistrict.state.name}` : "Not listed"],
    ["Published services", (p: typeof ordered[number]) => p.services.length ? p.services.map((s) => s.title).join(", ") : "Not listed"],
    ["Service coverage", (p: typeof ordered[number]) => { const areas = [...new Set(p.serviceAreas.map((a) => a.city?.name ?? a.district?.name ?? a.state.name))]; return areas.length ? areas.join(", ") : "Not listed"; }],
    ["Portfolio projects", (p: typeof ordered[number]) => String(p.portfolios.length)],
  ].map(([label, render]) => <tr key={label as string} className="border-t border-midnight/10"><th className="bg-midnight/[0.03] p-4 font-semibold text-slate-600">{label as string}</th>{ordered.map((p) => <td key={p.id} className="border-l border-midnight/10 p-4 leading-6 text-slate-700">{(render as (provider: typeof ordered[number]) => React.ReactNode)(p)}</td>)}</tr>)}
  <tr className="border-t border-midnight/10"><th className="bg-midnight/[0.03] p-4 text-slate-600">Next step</th>{ordered.map((p) => <td key={p.id} className="border-l border-midnight/10 p-4"><Link href={`/providers/${p.slug}`} className="inline-flex rounded-full bg-midnight px-4 py-2.5 text-xs font-bold text-white hover:bg-midnight-raised">View profile & book</Link></td>)}</tr>
  </tbody></table></div><p className="mt-4 text-xs leading-5 text-slate-500">Comparison uses information currently published by each verified professional. Package inclusions, travel fees and final availability should be confirmed on the full profile before booking.</p></>}
  </Container></div>;
}
