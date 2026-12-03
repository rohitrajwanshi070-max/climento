"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import type { FormState } from "@/features/auth/form-state";
import { queuePartnerPayout } from "./payout-service";
import { initiatePartnerPayout, requeueFailedPartnerPayout } from "./payout-transfer-service";
import { createInAppNotification } from "@/features/notifications/service";
import { prisma } from "@/lib/prisma";

export async function queuePartnerPayoutAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many payout actions. Please wait and try again." };
    throw error;
  }
  const commissionId = String(formData.get("commissionId") ?? "").trim();
  if (!commissionId || commissionId.length > 64) return { error: "Invalid commission reference." };
  const result = await queuePartnerPayout(user.id, commissionId);
  if (!result.ok) return { error: result.error };
  revalidatePath("/admin/payouts");
  revalidatePath("/provider");
  revalidatePath("/agency");
  revalidatePath("/notifications");
  return { success: "Payable reserved in the manual payout review queue. No bank transfer was initiated." };
}

export async function initiatePartnerPayoutAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many payout actions. Please wait and try again." };
    throw error;
  }
  const payoutId = String(formData.get("payoutId") ?? "").trim();
  if (!payoutId || payoutId.length > 64) return { error: "Invalid payout reference." };
  const result = await initiatePartnerPayout(user.id, payoutId);
  if (!result.ok) return { error: result.error };
  revalidatePath("/admin/payouts");
  revalidatePath("/provider/earnings");
  revalidatePath("/agency/earnings");
  revalidatePath("/notifications");
  return { success: result.status === "PAID" ? "RazorpayX confirmed this payout as paid." : result.status === "FAILED" ? "RazorpayX reported payout failure. Review the gateway reason; no automatic retry was started." : "Payout request accepted or already submitted. Final status will be reconciled from signed RazorpayX webhooks." };
}


export async function requeueFailedPartnerPayoutAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many payout actions. Please wait and try again." };
    throw error;
  }
  const payoutId = String(formData.get("payoutId") ?? "").trim();
  if (!payoutId || payoutId.length > 64) return { error: "Invalid payout reference." };
  const result = await requeueFailedPartnerPayout(user.id, payoutId);
  if (!result.ok) return { error: result.error };
  revalidatePath("/admin/payouts");
  revalidatePath("/provider/earnings");
  revalidatePath("/agency/earnings");
  revalidatePath("/notifications");
  return { success: "A fresh payout review was created. A different administrator must initiate the bank transfer." };
}

export async function verifyPayoutAccountAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many payout review actions. Please wait and try again." };
    throw error;
  }
  const payoutAccountId = String(formData.get("payoutAccountId") ?? "").trim();
  const confirmation = String(formData.get("confirmation") ?? "");
  if (!payoutAccountId || payoutAccountId.length > 64 || confirmation !== "CONFIRM_BANK_REVIEW") {
    return { error: "Confirm that the bank destination was checked in the RazorpayX dashboard." };
  }
  try {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "PayoutAccount" WHERE "id" = ${payoutAccountId} FOR UPDATE`;
      const account = await tx.payoutAccount.findFirst({
        where: { id: payoutAccountId, verifiedAt: null, gatewayFundAccountId: { not: null } },
        select: {
          id: true, gatewayFundAccountId: true, maskedDestination: true, providerId: true, agencyId: true,
          provider: { select: { userId: true } },
          agency: { select: { ownerId: true } },
        },
      });
      if (!account) throw new Error("Pending payout destination not found or already reviewed.");
      const hasExactlyOneOwner = Boolean(account.providerId) !== Boolean(account.agencyId);
      const recipientId = account.provider?.userId ?? account.agency?.ownerId;
      if (!hasExactlyOneOwner || !recipientId) throw new Error("Payout destination ownership is invalid. Escalate for manual review.");
      const changed = await tx.payoutAccount.updateMany({
        where: { id: account.id, verifiedAt: null, gatewayFundAccountId: account.gatewayFundAccountId },
        data: { verifiedAt: new Date() },
      });
      if (changed.count !== 1) throw new Error("Payout destination was updated by another administrator.");
      await tx.auditLog.create({
        data: {
          actorId: user.id, action: "payout_account.manually_verified",
          entityType: "PayoutAccount", entityId: account.id,
          metadata: { gatewayFundAccountId: account.gatewayFundAccountId, maskedDestination: account.maskedDestination, providerId: account.providerId, agencyId: account.agencyId, reviewMethod: "RAZORPAYX_DASHBOARD" },
        },
      });
      await createInAppNotification(tx, {
        userId: recipientId, type: "PAYOUT_UPDATE", title: "Payout bank account verified",
        body: "Climento has verified your registered payout destination. Eligible earnings can now enter the payout review process.",
        link: account.providerId ? "/provider/earnings" : "/agency/earnings",
      });
    }, { isolationLevel: "Serializable" });
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Payout destination verification failed. Please retry." };
  }
  revalidatePath("/admin/payouts");
  revalidatePath("/provider/earnings");
  revalidatePath("/agency/earnings");
  revalidatePath("/notifications");
  return { success: "Payout destination verified and is now eligible for payout review." };
}

export async function rejectPayoutAccountAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["ADMIN", "SUPER_ADMIN"]);
  try { await enforceSharedRateLimit("account", user.id); }
  catch (error) {
    if (error instanceof RateLimitedError) return { error: "Too many payout review actions. Please wait and try again." };
    throw error;
  }

  const payoutAccountId = String(formData.get("payoutAccountId") ?? "").trim();
  const reason = String(formData.get("reason") ?? "").trim().replace(/\s+/g, " ");
  if (!payoutAccountId || payoutAccountId.length > 64) return { error: "Invalid payout destination reference." };
  if (reason.length < 10 || reason.length > 300) return { error: "Enter a clear rejection reason (10–300 characters)." };

  const account = await prisma.payoutAccount.findFirst({
    where: { id: payoutAccountId, verifiedAt: null, gatewayFundAccountId: { not: null } },
    select: {
      id: true, gatewayFundAccountId: true, maskedDestination: true, providerId: true, agencyId: true,
      provider: { select: { userId: true } },
      agency: { select: { ownerId: true } },
    },
  });
  if (!account) return { error: "Pending payout destination not found or already reviewed." };
  const recipientId = account.provider?.userId ?? account.agency?.ownerId;
  if (!recipientId) return { error: "Payout destination has no active owner. Contact engineering support." };

  await prisma.$transaction(async (tx) => {
    const deleted = await tx.payoutAccount.deleteMany({
      where: { id: account.id, verifiedAt: null, gatewayFundAccountId: account.gatewayFundAccountId, payouts: { none: {} } },
    });
    if (deleted.count !== 1) throw new Error("This destination is linked to a payout or changed during review. It cannot be rejected automatically; escalate for manual reconciliation.");
    await tx.auditLog.create({
      data: {
        actorId: user.id, action: "payout_account.rejected",
        entityType: "PayoutAccount", entityId: account.id,
        metadata: { gatewayFundAccountId: account.gatewayFundAccountId, maskedDestination: account.maskedDestination, providerId: account.providerId, agencyId: account.agencyId, reason },
      },
    });
    await createInAppNotification(tx, {
      userId: recipientId, type: "PAYOUT_UPDATE", title: "Payout bank account needs correction",
      body: "Your submitted payout destination was not approved. Reason: " + reason + " You can submit corrected bank details from your earnings page.",
      link: account.providerId ? "/provider/earnings" : "/agency/earnings",
    });
  });

  revalidatePath("/admin/payouts");
  revalidatePath("/provider/earnings");
  revalidatePath("/agency/earnings");
  revalidatePath("/notifications");
  return { success: "Pending destination rejected. The partner has been notified and can submit corrected details." };
}
