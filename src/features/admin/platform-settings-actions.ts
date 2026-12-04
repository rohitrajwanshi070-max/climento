"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import type { FormState } from "@/features/auth/form-state";
import { updatePlatformSettings } from "./platform-settings";
import { parsePercentInput } from "@/lib/platform-settings-values";

export async function updatePlatformSettingsAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["SUPER_ADMIN"]);
  try {
    await enforceSharedRateLimit("account", user.id);
  } catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many settings changes. Please wait and try again." };
    throw error;
  }

  const commissionBps = parsePercentInput(String(formData.get("commissionPercent") ?? ""));
  const depositBps = parsePercentInput(String(formData.get("depositPercent") ?? ""));
  if (commissionBps === null) {
    return { fieldErrors: { commissionPercent: "Enter a commission from 0.00% to 100.00%, with up to 2 decimal places." } };
  }
  if (depositBps === null || depositBps < 1) {
    return { fieldErrors: { depositPercent: "Enter a deposit from 0.01% to 100.00%, with up to 2 decimal places." } };
  }

  await updatePlatformSettings({ actorId: user.id, commissionBps, depositBps });
  revalidatePath("/admin/settings");
  revalidatePath("/admin");
  return { success: "Platform settings saved. These defaults apply to new booking requests only." };
}
