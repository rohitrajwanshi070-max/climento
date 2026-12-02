import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, BadgeCheck, CalendarDays, CheckCircle2, Clock3, MapPin, ShieldCheck } from "lucide-react";
import { Container } from "@/components/ui/container";
import { ButtonLink } from "@/components/ui/button";
import { ProviderBookingForm } from "@/components/marketplace/provider-booking-form";
import { AgencyBookingForm } from "@/components/marketplace/agency-booking-form";
import { PROVIDER_TYPE_LABELS } from "@/constants/providers";
import { prisma } from "@/lib/prisma";
import { SITE } from "@/config/site";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

async function getPublicService(slug: string) {
  return prisma.service.findFirst({
    where: {
      slug,
      status: "PUBLISHED",
      category: { isActive: true },
      OR: [
        { provider: { isActive: true, verificationStatus: "VERIFIED", user: { status: "ACTIVE" } } },
        { agency: { isActive: true, verificationStatus: "VERIFIED", owner: { status: "ACTIVE" } } },
      ],
    },
    select: {
      id: true, title: true, summary: true, description: true, tags: true, startingPrice: true, publishedAt: true,
      category: { select: { name: true, slug: true } },
      packages: { where: { isActive: true }, orderBy: { sortOrder: "asc" }, select: {
        id: true, name: true, tier: true, description: true, price: true, durationHours: true, deliveryDays: true, inclusions: true,
      } },
      provider: {
        select: {
          id: true, slug: true, displayName: true, type: true, headline: true, coverImageUrl: true,
          verificationStatus: true, contactPhone: true, startingPrice: true,
          baseDistrict: { select: { name: true, state: { select: { name: true } } } },
          availability: { where: { status: "AVAILABLE", startsAt: { gte: new Date(), lt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000) } }, orderBy: { startsAt: "asc" }, take: 40, select: { id: true, startsAt: true, endsAt: true } },
          bookings: { where: { status: { in: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS"] }, endAt: { gt: new Date() } }, select: { startAt: true, endAt: true } },
        },
      },
      agency: {
        select: { slug: true, name: true, tagline: true, contactEmail: true, contactPhone: true, websiteUrl: true, verificationStatus: true, availability: { where: { status: "AVAILABLE", startsAt: { gte: new Date(), lt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000) } }, orderBy: { startsAt: "asc" }, take: 40, select: { id: true, startsAt: true, endsAt: true } }, bookings: { where: { status: { in: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS"] }, endAt: { gt: new Date() } }, select: { startAt: true, endAt: true } }, baseDistrict: { select: { name: true, state: { select: { name: true } } } }, baseCity: { select: { name: true, district: { select: { name: true, state: { select: { name: true } } } } } } },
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
  const service = await getPublicService(slug);
  const title = service?.title ?? "Creative service";
  const description = service?.summary ?? "Explore a verified creative service on Climento.";
  const url = `${SITE.url}/services/${slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: "website", siteName: SITE.name, title, description, url },
    twitter: { card: "summary", title, description },
  };
}

export default async function PublicServicePage({ params }: Props) {
  const { slug } = await params;
  const service = await getPublicService(slug);
  if (!service) notFound();

  const provider = service.provider;
  const agency = service.agency;
  const ownerName = provider?.displayName ?? agency?.name ?? "Creative professional";
  const ownerHref = provider ? `/providers/${provider.slug}` : agency ? `/agencies/${agency.slug}` : "/explore";
  const location = provider?.baseDistrict
    ? `${provider.baseDistrict.name}, ${provider.baseDistrict.state.name}`
    : agency?.baseCity
      ? `${agency.baseCity.name}, ${agency.baseCity.district.name}, ${agency.baseCity.district.state.name}`
      : agency?.baseDistrict
        ? `${agency.baseDistrict.name}, ${agency.baseDistrict.state.name}`
        : "India";
  const availableSlots = provider?.availability.filter((slot) =>
    !provider.bookings.some((booking) => booking.startAt < slot.endsAt && booking.endAt > slot.startsAt),
  ) ?? [];
  const agencyAvailableSlots = agency?.availability.filter((slot) => !agency.bookings.some((booking) => booking.startAt < slot.endsAt && booking.endAt > slot.startsAt)) ?? [];

  return (
    <div className="min-h-screen bg-ivory">
      <section className="bg-midnight-deep py-12 text-white sm:py-16">
        <Container>
          <Link href="/explore" className="inline-flex items-center gap-2 text-sm font-semibold text-mist hover:text-white"><ArrowLeft className="h-4 w-4" /> Explore marketplace</Link>
          <p className="mt-7 text-xs font-bold uppercase tracking-[0.2em] text-peach">{service.category.name}</p>
          <h1 className="mt-3 max-w-4xl font-display text-4xl font-extrabold tracking-tight sm:text-5xl">{service.title}</h1>
          {service.summary ? <p className="mt-4 max-w-3xl text-base leading-8 text-mist sm:text-lg">{service.summary}</p> : null}
          <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm text-mist">
            <Link href={ownerHref} className="inline-flex items-center gap-2 font-semibold text-white underline underline-offset-4"><BadgeCheck className="h-4 w-4 text-peach" />{ownerName}</Link>
            {provider ? <span>{PROVIDER_TYPE_LABELS[provider.type]}</span> : <span>Verified agency</span>}
            <span className="inline-flex items-center gap-2"><MapPin className="h-4 w-4 text-peach" />{location}</span>
            {service.startingPrice ? <span>Starting at <strong className="text-white">{priceLabel(service.startingPrice)}</strong></span> : null}
          </div>
        </Container>
      </section>

      <Container className="grid gap-10 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div>
          <section className="rounded-2xl border border-midnight/10 bg-white p-6 sm:p-8">
            <h2 className="font-display text-2xl font-extrabold text-midnight">Service overview</h2>
            <p className="mt-4 whitespace-pre-line leading-8 text-slate-700">{service.description || service.summary || "The service provider will share more details when you contact them."}</p>
            {service.tags.length ? <div className="mt-6 flex flex-wrap gap-2">{service.tags.map((tag) => <span key={tag} className="rounded-full bg-ivory px-3 py-1.5 text-xs font-semibold text-midnight">{tag}</span>)}</div> : null}
          </section>

          <section className="mt-8">
            <h2 className="font-display text-2xl font-extrabold text-midnight">Available packages</h2>
            {service.packages.length ? <div className="mt-5 grid gap-4 md:grid-cols-2">{service.packages.map((item) => <article key={item.id} className="rounded-2xl border border-midnight/10 bg-white p-6"><p className="text-xs font-bold uppercase tracking-wider text-peach-deep">{item.tier}</p><h3 className="mt-2 font-display text-xl font-bold text-midnight">{item.name}</h3><p className="mt-3 text-2xl font-extrabold text-midnight">{priceLabel(item.price)}</p>{item.description ? <p className="mt-3 text-sm leading-6 text-slate-600">{item.description}</p> : null}<div className="mt-4 flex flex-wrap gap-3 text-xs text-slate-500">{item.durationHours ? <span className="inline-flex items-center gap-1"><Clock3 className="h-3.5 w-3.5" />{item.durationHours.toString()} hours</span> : null}{item.deliveryDays ? <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{item.deliveryDays} days delivery</span> : null}</div>{item.inclusions.length ? <ul className="mt-5 space-y-2 border-t border-midnight/10 pt-4">{item.inclusions.map((inclusion) => <li key={inclusion} className="flex gap-2 text-sm text-slate-700"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-peach-deep" />{inclusion}</li>)}</ul> : null}</article>)}</div> : <p className="mt-4 rounded-xl border border-midnight/10 bg-white p-5 text-sm text-slate-600">Package details are not available right now.</p>}
          </section>
        </div>

        <aside className="h-fit space-y-5 lg:sticky lg:top-28">
          {provider ? <div className="rounded-2xl border border-midnight/10 bg-white p-6 shadow-sm"><p className="text-xs font-bold uppercase tracking-[0.18em] text-peach-deep">Book with a verified professional</p><h2 className="mt-3 font-display text-xl font-extrabold text-midnight">Request this service</h2><p className="mt-2 text-sm leading-relaxed text-slate-600">Choose a package and available time to send a booking request. Payment is not collected at this stage.</p><ProviderBookingForm serviceId={service.id} serviceTitle={service.title} packages={service.packages.map((item) => ({ id: item.id, name: item.name, price: item.price.toString() }))} slots={availableSlots.map((slot) => ({ id: slot.id, startsAt: slot.startsAt.toISOString(), endsAt: slot.endsAt.toISOString() }))} /><Link href={ownerHref} className="mt-5 block text-center text-sm font-semibold text-midnight underline underline-offset-4">View professional profile</Link></div> : <div className="rounded-2xl border border-midnight/10 bg-white p-6 shadow-sm"><p className="text-xs font-bold uppercase tracking-[0.18em] text-peach-deep">Verified agency service</p><h2 className="mt-3 font-display text-xl font-extrabold text-midnight">Request this service</h2><p className="mt-2 text-sm leading-relaxed text-slate-600">Choose a package and an agency-published time slot. The agency will review your request. No payment is collected yet.</p><AgencyBookingForm serviceId={service.id} serviceTitle={service.title} packages={service.packages.map((item) => ({ id: item.id, name: item.name, price: item.price.toString() }))} slots={agencyAvailableSlots.map((slot) => ({ id: slot.id, startsAt: slot.startsAt.toISOString(), endsAt: slot.endsAt.toISOString() }))}/><div className="mt-5 space-y-3">{agency?.contactPhone ? <a href={"tel:" + agency.contactPhone} className="text-sm font-semibold text-midnight">{agency.contactPhone}</a> : null}{agency?.contactEmail ? <a href={"mailto:" + agency.contactEmail} className="block break-all text-sm font-semibold text-midnight">{agency.contactEmail}</a> : null}{agency?.websiteUrl ? <a href={agency.websiteUrl} target="_blank" rel="noreferrer" className="text-sm font-semibold text-midnight underline">Visit agency website</a> : null}</div><ButtonLink href={ownerHref} variant="dark" className="mt-6 w-full">View agency profile</ButtonLink></div>}
          <div className="rounded-2xl border border-midnight/10 bg-white p-5"><p className="flex items-center gap-2 text-sm font-bold text-midnight"><ShieldCheck className="h-5 w-5 text-peach-deep" />Climento verified listing</p><p className="mt-2 text-xs leading-5 text-slate-500">This page is visible only while its service and listing owner are active, verified and approved for public display.</p></div>
        </aside>
      </Container>
    </div>
  );
}
