import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CmsMarkdown } from "@/components/marketing/cms-markdown";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

async function getPage(slug: string) {
  return prisma.cmsPage.findFirst({
    where: { slug, status: "PUBLISHED" },
    select: { title: true, body: true, seoTitle: true, seoDescription: true, updatedAt: true },
  });
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const page = await getPage(slug);
  if (!page) return { title: "Page not found | Climento" };
  return {
    title: page.seoTitle || page.title,
    description: page.seoDescription || undefined,
    alternates: { canonical: `/pages/${slug}` },
  };
}

export default async function PublishedContentPage({ params }: Props) {
  const { slug } = await params;
  const page = await getPage(slug);
  if (!page) notFound();
  return (
    <article className="mx-auto max-w-4xl px-5 py-16 sm:px-8 sm:py-24">
      <header className="mb-10 border-b border-midnight/10 pb-7">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-peach-deep">Climento information</p>
        <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight text-midnight sm:text-5xl">{page.title}</h1>
        <p className="mt-4 text-xs text-slate-500">Updated {new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" }).format(page.updatedAt)}</p>
      </header>
      <CmsMarkdown source={page.body} />
    </article>
  );
}
