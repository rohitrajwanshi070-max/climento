import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BadgeCheck, MapPin, Star } from "lucide-react";
import Image from "next/image";
import { ButtonLink } from "@/components/ui/button";
import { ProviderBookingForm } from "@/components/marketplace/provider-booking-form";
import { Container } from "@/components/ui/container";
import { PROVIDER_TYPE_LABELS } from "@/constants/providers";
import { prisma } from "@/lib/prisma";
import { SITE } from "@/config/site";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

async function getPublicProvider(slug: string) {
  try {
    return await prisma.provider.findFirst({
      where: {
        slug,
        isActive: true,
        verificationStatus: "VERIFIED",
        user: { status: "ACTIVE" },
      },
      select: {
        displayName: true,
        headline: true,
        bio: true,
        type: true,
        experienceYears: true,
        languages: true,
        coverImageUrl: true,
        ratingAvg: true,
        ratingCount: true,
        reviews: { where: { status: "PUBLISHED" }, orderBy: { publishedAt: "desc" }, take: 12, select: { id: true, rating: true, title: true, body: true, publishedAt: true, customer: { select: { user: { select: { name: true } } } } } },
        portfolios: {
          where: { isPublished: true, assets: { some: { status: "READY", visibility: "PUBLIC", type: { in: ["IMAGE", "VIDEO"] } } } },
          orderBy: [{ sortOrder: "asc" }, { eventDate: "desc" }],
          take: 12,
          select: {
            id: true, title: true, description: true, eventDate: true,
            assets: {
              where: { status: "READY", visibility: "PUBLIC", type: { in: ["IMAGE", "VIDEO"] } },
              orderBy: { sortOrder: "asc" }, take: 8,
              select: { id: true, type: true, publicUrl: true, mimeType: true, altText: true, caption: true },
            },
          },
        },
        serviceAreas: {
          orderBy: [{ state: { name: "asc" } }, { district: { name: "asc" } }, { city: { name: "asc" } }],
          select: { state: { select: { name: true } }, district: { select: { name: true } }, city: { select: { name: true } }, travelFee: true },
        },
        startingPrice: true,
        availability: {
          where: { status: "AVAILABLE", startsAt: { gte: new Date(), lt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000) } },
          orderBy: { startsAt: "asc" },
          take: 30,
          select: { id: true, startsAt: true, endsAt: true },
        },
        bookings: {
          where: {
            status: { in: ["ACCEPTED", "CONFIRMED", "IN_PROGRESS"] },
            endAt: { gt: new Date() },
          },
          select: { startAt: true, endAt: true },
        },
        baseDistrict: { select: { name: true, state: { select: { name: true } } } },
        services: {
          where: { status: "PUBLISHED" },
          orderBy: { createdAt: "desc" },
          select: {
            id: true,
            slug: true,
            title: true,
            summary: true,
            startingPrice: true,
            category: { select: { name: true } },
            packages: {
              where: { isActive: true },
              orderBy: { sortOrder: "asc" },
              select: { id: true, name: true, price: true, description: true },
            },
          },
        },
      },
    });
  } catch (error) {
    console.error("[providers] failed to load public profile", error);
    return null;
  }
}

function priceLabel(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(value));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const provider = await getPublicProvider(slug);
  const title = provider ? provider.displayName : "Professional profile";
  const description = provider?.headline ?? "Explore a verified creative professional on Climento.";
  const url = `${SITE.url}/providers/${slug}`;
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "profile",
      siteName: SITE.name,
      title,
      description,
      url,
      ...(provider?.coverImageUrl ? { images: [{ url: provider.coverImageUrl }] } : {}),
    },
    twitter: {
      card: provider?.coverImageUrl ? "summary_large_image" : "summary",
      title,
      description,
      ...(provider?.coverImageUrl ? { images: [provider.coverImageUrl] } : {}),
    },
  };
}

export default async function ProviderProfilePage({ params }: Props) {
  const { slug } = await params;
  const provider = await getPublicProvider(slug);
  if (!provider) notFound();

  const location = provider.baseDistrict
    ? `${provider.baseDistrict.name}, ${provider.baseDistrict.state.name}`
    : "India";
  const startingPrice = priceLabel(provider.startingPrice);
  const availableSlots = provider.availability.filter((slot) =>
    !provider.bookings.some((booking) => booking.startAt < slot.endsAt && booking.endAt > slot.startsAt),
  );

  const profileUrl = `${SITE.url}/providers/${(await params).slug}`;
  const structuredProfile = {
    "@context": "https://schema.org",
    "@type": "ProfessionalService",
    name: provider.displayName,
    description: provider.headline ?? provider.bio ?? `Verified ${PROVIDER_TYPE_LABELS[provider.type]} on Climento`,
    url: profileUrl,
    image: provider.coverImageUrl ?? undefined,
    areaServed: provider.serviceAreas.map((area) => ({
      "@type": "AdministrativeArea",
      name: [area.city?.name, area.district?.name, area.state.name].filter(Boolean).join(", "),
    })),
    ...(provider.ratingCount > 0 ? { aggregateRating: { "@type": "AggregateRating", ratingValue: Number(provider.ratingAvg), reviewCount: provider.ratingCount, bestRating: 5, worstRating: 1 } } : {}),
    ...(provider.startingPrice ? { priceRange: `INR ${Number(provider.startingPrice)}+` } : {}),
    provider: { "@type": "Organization", name: SITE.name, url: SITE.url },
  };

  return (
    <div className="min-h-screen bg-ivory">\n      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredProfile).replace(/</g, "\\\\u003c") }} />
      <section className="relative overflow-hidden bg-midnight-deep text-white">
        {provider.coverImageUrl ? (
          <div aria-hidden="true" className="absolute inset-0 bg-cover bg-center opacity-25" style={{ backgroundImage: `url("${provider.coverImageUrl}")` }} />
        ) : null}
        <div className="absolute inset-0 bg-gradient-to-r from-midnight-deep via-midnight-deep/95 to-midnight-deep/70" />
        <Container className="relative py-14 sm:py-20">
          <Link href="/explore" className="inline-flex items-center gap-2 text-sm font-semibold text-mist hover:text-white">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Explore services
          </Link>
          <div className="mt-10 max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-peach/30 bg-white/5 px-3 py-1.5 text-xs font-bold uppercase tracking-wider text-peach">
              <BadgeCheck className="h-4 w-4" aria-hidden="true" /> Verified professional
            </div>
            <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight sm:text-6xl">{provider.displayName}</h1>
            <p className="mt-4 text-lg text-mist">{provider.headline ?? PROVIDER_TYPE_LABELS[provider.type]}</p>
            <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 text-sm text-mist">
              <span className="inline-flex items-center gap-2"><MapPin className="h-4 w-4 text-peach" />{location}</span>
              <span className="inline-flex items-center gap-2"><Star className="h-4 w-4 fill-peach text-peach" />{provider.ratingCount ? `${Number(provider.ratingAvg).toFixed(1)} · ${provider.ratingCount} reviews` : "New profile"}</span>
              <span>{provider.experienceYears} years of experience</span>
            </div>
            {startingPrice ? <p className="mt-5 text-sm text-mist">Services from <strong className="text-white">{startingPrice}</strong></p> : null}
          </div>
        </Container>
      </section>

      <Container className="grid gap-10 py-12 sm:py-16 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div>
          <section>
            <h2 className="font-display text-2xl font-extrabold text-midnight">About this professional</h2>
            <p className="mt-4 whitespace-pre-line leading-8 text-slate-700">{provider.bio || "This professional profile is being completed. Please check back for more details."}</p>
            {provider.languages.length ? <p className="mt-4 text-sm text-slate-600"><strong className="text-midnight">Languages:</strong> {provider.languages.join(", ")}</p> : null}
            {provider.serviceAreas.length ? (
              <div className="mt-6">
                <h3 className="text-sm font-bold text-midnight">Areas served</h3>
                <div className="mt-3 flex flex-wrap gap-2">
                  {provider.serviceAreas.map((area, index) => {
                    const values = [area.city?.name, area.district?.name, area.state.name].filter(Boolean) as string[];
                    const label = values.filter((value, position) => values.indexOf(value) === position).join(", ");
                    return <span key={label + "-" + index} className="rounded-full border border-midnight/10 bg-white px-3 py-2 text-xs font-medium text-slate-700">{label}{area.travelFee ? " · Travel fee from " + priceLabel(area.travelFee) : ""}</span>;
                  })}
                </div>
              </div>
            ) : null}
          </section>

          <section className="mt-12" aria-labelledby="portfolio-heading">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div><p className="text-xs font-bold uppercase tracking-[0.18em] text-peach-deep">Selected work</p><h2 id="portfolio-heading" className="mt-2 font-display text-2xl font-extrabold text-midnight">Portfolio and real projects</h2></div>
              <span className="text-sm text-slate-500">{provider.portfolios.length} published projects</span>
            </div>
            {provider.portfolios.length ? (
              <div className="mt-6 space-y-8">
                {provider.portfolios.map((project) => (
                  <article key={project.id} className="overflow-hidden rounded-2xl border border-midnight/10 bg-white p-5 shadow-sm sm:p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div><h3 className="font-display text-xl font-bold text-midnight">{project.title}</h3>{project.eventDate ? <p className="mt-1 text-xs text-slate-500">{new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }).format(project.eventDate)}</p> : null}</div>
                      <span className="rounded-full bg-ivory px-3 py-1 text-xs font-semibold text-slate-600">{project.assets.length} photos / videos</span>
                    </div>
                    {project.description ? <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-600">{project.description}</p> : null}
                    <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {project.assets.filter((asset) => asset.publicUrl).map((asset) => (
                        <figure key={asset.id} className="min-w-0 overflow-hidden rounded-xl bg-midnight/5">
                          {asset.type === "IMAGE" ? <div className="relative aspect-[4/3]"><Image src={asset.publicUrl!} alt={asset.altText || asset.caption || project.title} fill sizes="(max-width: 640px) 50vw, 30vw" className="object-cover" unoptimized /></div> : <video controls preload="metadata" playsInline className="aspect-[4/3] w-full bg-black object-contain"><source src={asset.publicUrl!} type={asset.mimeType} />Your browser does not support video playback.</video>}
                          {asset.caption ? <figcaption className="px-3 py-2 text-xs leading-5 text-slate-600">{asset.caption}</figcaption> : null}
                        </figure>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            ) : <p className="mt-4 rounded-xl border border-midnight/10 bg-white p-5 text-sm text-slate-600">This professional has not published portfolio projects yet.</p>}
          </section>
          <section className="mt-12">
            <h2 className="font-display text-2xl font-extrabold text-midnight">Customer reviews</h2>
            {provider.reviews.length ? <div className="mt-5 space-y-4">{provider.reviews.map((review) => <article key={review.id} className="rounded-2xl border border-midnight/10 bg-white p-5"><p className="text-sm font-bold text-amber-600">{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)} <span className="text-slate-500">{review.rating}/5</span></p>{review.title ? <h3 className="mt-2 font-semibold text-midnight">{review.title}</h3> : null}<p className="mt-2 whitespace-pre-wrap text-sm leading-7 text-slate-600">{review.body}</p><p className="mt-3 text-xs text-slate-500">By {review.customer.user.name}</p></article>)}</div> : <p className="mt-4 rounded-xl border border-midnight/10 bg-white p-5 text-sm text-slate-600">No published reviews yet.</p>}
          </section>

          <section id="published-services" className="mt-12 scroll-mt-28">
            <h2 className="font-display text-2xl font-extrabold text-midnight">Published services</h2>
            {provider.services.length ? (
              <div className="mt-5 grid gap-5 sm:grid-cols-2">
                {provider.services.map((service) => (
                  <article key={service.id} className="rounded-2xl border border-midnight/10 bg-white p-6 shadow-sm">
                    <p className="text-xs font-bold uppercase tracking-wider text-peach-deep">{service.category.name}</p>
                    <h3 className="mt-2 font-display text-xl font-bold text-midnight"><Link href={`/services/${service.slug}`} className="hover:underline">{service.title}</Link></h3>
                    {service.summary ? <p className="mt-2 text-sm leading-relaxed text-slate-600">{service.summary}</p> : null}
                    {service.packages.length ? (
                      <ul className="mt-5 space-y-3 border-t border-midnight/10 pt-4">
                        {service.packages.map((item) => (
                          <li key={item.id} className="flex items-start justify-between gap-3 text-sm">
                            <span className="font-semibold text-midnight">{item.name}</span>
                            <span className="shrink-0 font-bold text-midnight">{priceLabel(item.price)}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <Link href={`/services/${service.slug}`} className="mt-4 inline-flex items-center text-sm font-semibold text-midnight underline underline-offset-4">View full service details</Link>
                    <ProviderBookingForm
                      serviceId={service.id}
                      serviceTitle={service.title}
                      packages={service.packages.map((item) => ({ id: item.id, name: item.name, price: item.price.toString() }))}
                      slots={availableSlots.map((slot) => ({ id: slot.id, startsAt: slot.startsAt.toISOString(), endsAt: slot.endsAt.toISOString() }))}
                    />
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-4 rounded-xl border border-midnight/10 bg-white p-5 text-sm text-slate-600">This professional has not published any services yet.</p>
            )}
          </section>
        </div>

        <aside className="h-fit rounded-2xl border border-midnight/10 bg-white p-6 shadow-sm lg:sticky lg:top-28">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-peach-deep">Climento marketplace</p>
          <h2 className="mt-3 font-display text-xl font-extrabold text-midnight">Ready to book this professional?</h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">Choose a published package and an available date to send a booking request. The professional can review your event details and respond through Climento.</p>
          <ButtonLink href="#published-services" variant="dark" className="mt-6 w-full">
            View packages and book <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </ButtonLink>
          <Link href="/explore" className="mt-4 block text-center text-sm font-semibold text-midnight underline underline-offset-4">Browse other services</Link>
        </aside>
      </Container>
    </div>
  );
}
