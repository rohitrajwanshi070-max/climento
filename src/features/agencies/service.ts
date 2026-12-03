import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { slugifyOr } from "@/lib/slug";
import type { AgencyProfileInput } from "./schemas";

export type AgencyProfileResult = { ok: true } | { ok: false; error: string; field?: string };

export async function updateAgencyProfile(userId: string, input: AgencyProfileInput): Promise<AgencyProfileResult> {
  const agency = await prisma.agency.findFirst({
    where: { ownerId: userId, isActive: true },
    select: { id: true },
  });
  if (!agency) return { ok: false, error: "Your active agency workspace could not be found." };

  const baseSlug = slugifyOr(input.name, "agency").slice(0, 60);
  let slug = baseSlug;
  const existing = await prisma.agency.findUnique({ where: { slug }, select: { id: true } });
  if (existing && existing.id !== agency.id) slug = `${baseSlug}-${agency.id.slice(-6).toLowerCase()}`;

  try {
    await prisma.agency.update({
      where: { id: agency.id },
      data: {
        name: input.name,
        slug,
        tagline: input.tagline || null,
        description: input.description || null,
        websiteUrl: input.websiteUrl || null,
        contactEmail: input.contactEmail || null,
        contactPhone: input.contactPhone || null,
        addressLine: input.addressLine || null,
      },
    });
    return { ok: true };
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return { ok: false, field: "name", error: "This agency name is already in use. Try a slightly different name." };
    }
    throw error;
  }
}
