"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import type { FormState } from "@/features/auth/form-state";

const pageSchema = z.object({
  pageId: z.string().max(64).optional(),
  slug: z.string().trim().toLowerCase().min(2).max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use a lowercase URL slug with hyphens."),
  title: z.string().trim().min(3).max(120),
  body: z.string().trim().min(1).max(50000),
  seoTitle: z.string().trim().max(70).optional(),
  seoDescription: z.string().trim().max(170).optional(),
  status: z.enum(["DRAFT", "PUBLISHED"]),
});

export async function saveCmsPageAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many content changes. Please wait and try again." };
    throw error;
  }
  const parsed = pageSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the page content." };
  const data = parsed.data;
  try {
    await prisma.$transaction(async (tx) => {
      const page = data.pageId
        ? await tx.cmsPage.update({ where: { id: data.pageId }, data: { slug: data.slug, title: data.title, body: data.body, seoTitle: data.seoTitle || null, seoDescription: data.seoDescription || null, status: data.status, updatedById: user.id } })
        : await tx.cmsPage.create({ data: { slug: data.slug, title: data.title, body: data.body, seoTitle: data.seoTitle || null, seoDescription: data.seoDescription || null, status: data.status, updatedById: user.id } });
      await tx.auditLog.create({ data: { actorId: user.id, action: data.status === "PUBLISHED" ? "cms.page.publish" : "cms.page.save", entityType: "CmsPage", entityId: page.id, metadata: { slug: page.slug, title: page.title, status: page.status } } });
    });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") return { error: "That page URL already exists. Choose a different slug." };
    throw error;
  }
  revalidatePath("/admin/content");
  revalidatePath("/"); revalidatePath("/legal");
  return { success: "Content page saved. Public rendering still depends on a published-page route being connected." };
}
