import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BadgeCheck, Globe, Mail, MapPin, Phone, Star, Users } from "lucide-react";
import { Container } from "@/components/ui/container";
import { ButtonLink } from "@/components/ui/button";
import { prisma } from "@/lib/prisma";
import { SITE } from "@/config/site";
import { getSession } from "@/lib/auth/session";
import { saveAgencyAction, removeAgencyAction } from "@/features/customer/favourite-actions";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

async function getAgency(slug: string) {
  return prisma.agency.findFirst({
    where: { slug, isActive: true, verificationStatus: "VERIFIED", owner: { status: "ACTIVE" } },
    select: {
      name: true, tagline: true, description: true, logoUrl: true, coverImageUrl: true,
      websiteUrl: true, contactEmail: true, contactPhone: true, addressLine: true,
      ratingAvg: true, ratingCount: true, startingPrice: true,
      baseDistrict: { select: { name: true, state: { select: { name: true } } } },
      baseCity: {
        select: {
          name: true,
          district: { select: { name: true, state: { select: { name: true } } } },
        },
      },
      members: { where: { status: "ACTIVE" }, select: { id: true } },
      services: {
        where: { status: "PUBLISHED" }, orderBy: { publishedAt: "desc" },
        select: { id: true, slug: true, title: true, summary: true, startingPrice: true, category: { select: { name: true } } },
      },
    },
  });
}

function priceLabel(value: unknown) {
  if (value === null || value === undefined) return null;
  return new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(value));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const agency = await getAgency(slug);
  const title = agency?.name ?? "Creative agency";
  const description = agency?.tagline ?? "Explore a verified creative agency on Climento.";
  const url = `${SITE.url}/agencies/${slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      siteName: SITE.name,
      title,
      description,
      url,
      ...(agency?.coverImageUrl ? { images: [{ url: agency.coverImageUrl }] } : {}),
    },
    twitter: {
      card: agency?.coverImageUrl ? "summary_large_image" : "summary",
      title,
      description,
      ...(agency?.coverImageUrl ? { images: [agency.coverImageUrl] } : {}),
    },
  };
}

export default async function AgencyProfilePage({ params }: Props) {
  const { slug } = await params;
  const agency = await getAgency(slug);
  if (!agency) notFound();
  const location = agency.baseCity
    ? `${agency.baseCity.name}, ${agency.baseCity.district.name}, ${agency.baseCity.district.state.name}`
    : agency.baseDistrict ? `${agency.baseDistrict.name}, ${agency.baseDistrict.state.name}` : "India";
  const startingPrice = priceLabel(agency.startingPrice);\n  const session = await getSession();\n  const isCustomer = session?.user.role === "CUSTOMER";\n  const saved = isCustomer ? await prisma.favourite.findUnique({ where: { userId_agencyId: { userId: session!.user.id, agencyId: (await prisma.agency.findUnique({ where: { slug }, select: { id: true } }))!.id } }, select: { id: true } }) : null;

  return (
    <div className="min-h-screen bg-ivory">
      <section className="relative overflow-hidden bg-midnight-deep text-white">
        {agency.coverImageUrl ? <div aria-hidden="true" className="absolute inset-0 bg-cover bg-center opacity-25" style={{ backgroundImage: `url("${agency.coverImageUrl}")` }} /> : null}
        <div className="absolute inset-0 bg-gradient-to-r from-midnight-deep via-midnight-deep/95 to-midnight-deep/70" />
        <Container className="relative py-14 sm:py-20">
          <Link href="/agencies" className="inline-flex items-center gap-2 text-sm font-semibold text-mist hover:text-white"><ArrowLeft className="h-4 w-4" /> All agencies</Link>
          <div className="mt-10 flex flex-col gap-6 sm:flex-row sm:items-center">
            {agency.logoUrl ? <div className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white p-2"><div role="img" aria-label={`${agency.name} logo`} className="h-full w-full rounded-lg bg-contain bg-center bg-no-repeat" style={{ backgroundImage: `url("${agency.logoUrl}")` }} /></div> : null}
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-peach/30 bg-white/5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-peach"><BadgeCheck className="h-4 w-4" /> Verified agency</div>
              <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight sm:text-6xl">{agency.name}</h1>
              {agency.tagline ? <p className="mt-4 text-lg text-mist">{agency.tagline}</p> : null}
              <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm text-mist">
                <span className="inline-flex items-center gap-2"><MapPin className="h-4 w-4 text-peach" />{location}</span>
                <span className="inline-flex items-center gap-2"><Star className="h-4 w-4 fill-peach text-peach" />{agency.ratingCount ? `${Number(agency.ratingAvg).toFixed(1)} · ${agency.ratingCount} reviews` : "New agency"}</span>
                <span className="inline-flex items-center gap-2"><Users className="h-4 w-4 text-peach" />{agency.members.length} active team members</span>
              </div>
              {startingPrice ? <p className="mt-5 text-sm text-mist">Services from <strong className="text-white">{startingPrice}</strong></p> : null}
            </div>
          </div>
        </Container>
      </section>
      <Container className="grid gap-10 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <section><h2 className="font-display text-2xl font-extrabold text-midnight">About this agency</h2><p className="mt-4 whitespace-pre-line leading-8 text-slate-700">{agency.description || "This agency profile is being completed. Please check back for more details."}</p></section>
          <section className="mt-12"><h2 className="font-display text-2xl font-extrabold text-midnight">Published services</h2>
            {agency.services.length ? <ul className="mt-5 grid gap-5 sm:grid-cols-2">{agency.services.map((service) => <li key={service.id}><article className="h-full rounded-2xl border border-midnight/10 bg-white p-6 shadow-sm"><p className="text-xs font-bold uppercase tracking-wider text-peach-deep">{service.category.name}</p><h3 className="mt-2 font-display text-xl font-bold text-midnight">{service.title}</h3>{service.summary ? <p className="mt-2 text-sm leading-relaxed text-slate-600">{service.summary}</p> : null}<p className="mt-4 text-sm text-slate-600">{priceLabel(service.startingPrice) ? <>From <strong className="text-midnight">{priceLabel(service.startingPrice)}</strong></> : "Contact for pricing"}</p><ButtonLink href={`/services/${service.slug}`} variant="outlineDark" className="mt-5 w-full">View service <ArrowRight className="h-4 w-4" /></ButtonLink></article></li>)}</ul> : <p className="mt-4 rounded-xl border border-midnight/10 bg-white p-5 text-sm text-slate-600">This agency has not published any services yet.</p>}
          </section>
        </div>
        <aside className="h-fit rounded-2xl border border-midnight/10 bg-white p-6 shadow-sm lg:sticky lg:top-28">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-peach-deep">Contact agency</p><h2 className="mt-3 font-display text-xl font-extrabold text-midnight">Discuss your project</h2><p className="mt-3 text-sm leading-relaxed text-slate-600">Reach out to this verified team to discuss your event, production requirements and availability.</p>
          <div className="mt-5 space-y-3">
            {agency.contactPhone ? <a href={`tel:${agency.contactPhone}`} className="flex items-center gap-2 text-sm font-semibold text-midnight"><Phone className="h-4 w-4" />{agency.contactPhone}</a> : null}
            {agency.contactEmail ? <a href={`mailto:${agency.contactEmail}`} className="flex items-center gap-2 break-all text-sm font-semibold text-midnight"><Mail className="h-4 w-4" />{agency.contactEmail}</a> : null}
            {agency.websiteUrl ? <a href={agency.websiteUrl} target="_blank" rel="noreferrer" className="flex items-center gap-2 break-all text-sm font-semibold text-midnight"><Globe className="h-4 w-4" />Visit website</a> : null}
            {agency.addressLine ? <p className="text-sm text-slate-600">{agency.addressLine}</p> : null}
          </div>
          {isCustomer ? <form action={saved ? removeAgencyAction : saveAgencyAction} className="mt-6"><input type="hidden" name="agencyId" value={(await prisma.agency.findUnique({ where: { slug }, select: { id: true } }))!.id} /><button type="submit" className="min-h-11 w-full rounded-full border border-midnight/20 px-4 text-sm font-bold text-midnight hover:border-peach-deep hover:bg-ivory">{saved ? "Remove from saved" : "Save this agency"}</button></form> : session ? null : <Link href={`/login?next=${encodeURIComponent(`/agencies/${slug}`)}`} className="mt-6 block text-center text-sm font-semibold text-midnight underline underline-offset-4">Sign in to save this agency</Link>}<Link href="/agencies" className="mt-4 block text-center text-sm font-semibold text-midnight underline underline-offset-4">Browse other agencies</Link>
        </aside>
      </Container>
    </div>
  );
}
