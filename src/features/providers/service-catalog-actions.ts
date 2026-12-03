"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { formDataToObject, zodFieldErrors, type FormState } from "@/features/auth/form-state";
import {
  packageAddOnIdSchema, packageAddOnSchema, packageIdSchema, providerPackageSchema,
  providerServiceIdSchema, providerServiceSchema,
} from "./service-catalog-schemas";
import {
  archiveProviderService, createProviderPackage, createProviderPackageAddOn, createProviderService,
  deactivateProviderAddOn, deactivateProviderPackage, setProviderServicePublished,
} from "./service-catalog-service";

async function enforceAccountLimit(userId: string): Promise<FormState | null> {
  try {
    await enforceSharedRateLimit("account", userId);
    return null;
  } catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many changes. Please wait a little and try again." };
    console.error("[shared-rate-limit] Provider catalogue mutation blocked");
    return { error: "This action is temporarily unavailable. Please try again shortly." };
  }
}

function refresh() {
  revalidatePath("/provider/services");
  revalidatePath("/provider");
}

export async function createProviderServiceAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["PROVIDER"]);
  const limited = await enforceAccountLimit(user.id);
  if (limited) return limited;
  const parsed = providerServiceSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const result = await createProviderService(user.id, parsed.data);
  if (!result.ok) return { error: result.error };
  refresh();
  return { success: "Service saved as a draft. Add a package before publishing." };
}

export async function createProviderPackageAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["PROVIDER"]);
  const limited = await enforceAccountLimit(user.id);
  if (limited) return limited;
  const parsed = providerPackageSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const result = await createProviderPackage(user.id, parsed.data);
  if (!result.ok) return { error: result.error };
  refresh();
  return { success: "Package added successfully." };
}

export async function createProviderPackageAddOnAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["PROVIDER"]);
  const limited = await enforceAccountLimit(user.id);
  if (limited) return limited;
  const parsed = packageAddOnSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const result = await createProviderPackageAddOn(user.id, parsed.data);
  if (!result.ok) return { error: result.error };
  refresh();
  return { success: "Extra service added to this package." };
}

export async function toggleProviderServicePublishedAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["PROVIDER"]);
  const limited = await enforceAccountLimit(user.id);
  if (limited) throw new Error(limited.error);
  const id = providerServiceIdSchema.parse(formData.get("id"));
  const publish = formData.get("publish") === "true";
  const result = await setProviderServicePublished(user.id, id, publish);
  if (!result.ok) throw new Error(result.error);
  refresh();
}

export async function archiveProviderServiceAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["PROVIDER"]);
  const limited = await enforceAccountLimit(user.id);
  if (limited) throw new Error(limited.error);
  const id = providerServiceIdSchema.parse(formData.get("id"));
  const result = await archiveProviderService(user.id, id);
  if (!result.ok) throw new Error(result.error);
  refresh();
}

export async function deactivateProviderPackageAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["PROVIDER"]);
  const limited = await enforceAccountLimit(user.id);
  if (limited) throw new Error(limited.error);
  const id = packageIdSchema.parse(formData.get("id"));
  const result = await deactivateProviderPackage(user.id, id);
  if (!result.ok) throw new Error(result.error);
  refresh();
}

export async function deactivateProviderAddOnAction(formData: FormData): Promise<void> {
  const { user } = await requireRole(["PROVIDER"]);
  const limited = await enforceAccountLimit(user.id);
  if (limited) throw new Error(limited.error);
  const id = packageAddOnIdSchema.parse(formData.get("id"));
  const result = await deactivateProviderAddOn(user.id, id);
  if (!result.ok) throw new Error(result.error);
  refresh();
}
