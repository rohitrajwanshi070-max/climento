import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { slugifyOr } from "@/lib/slug";
import type { ProviderProfileInput } from "./schemas";

export type ProviderProfileResult =
  | { ok: true }
  | { ok: false; error: string; field?: string };

export async function updateProviderProfile(userId: string, input: ProviderProfileInput): Promise<ProviderProfileResult> {
  const provider = await prisma.provider.findUnique({
    where: { userId },
    select: { id: true, slug: true },
  });
  if (!provider) return { ok: false, error: "Your professional profile could not be found." };

  const baseSlug = slugifyOr(input.displayName, "professional").slice(0, 60);
  let slug = baseSlug;
  const existing = await prisma.provider.findUnique({ where: { slug }, select: { id: true } });
  if (existing && existing.id !== provider.id) {
    slug = `${baseSlug}-${provider.id.slice(-6).toLowerCase()}`;
  }

  try {
    await prisma.provider.update({
      where: { id: provider.id },
      data: {
        displayName: input.displayName,
        slug,
        headline: input.headline || null,
        bio: input.bio || null,
        experienceYears: input.experienceYears,
        websiteUrl: input.websiteUrl || null,
        contactPhone: input.contactPhone || null,
      },
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, field: "displayName", error: "This professional name is already in use. Try a slightly different name." };
    }
    throw error;
  }
}
