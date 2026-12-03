import "server-only";
import { prisma } from "@/lib/prisma";
import { createRazorpayBankFundAccount, createRazorpayContact } from "@/lib/payments/razorpay";

type OwnerKind = "PROVIDER" | "AGENCY";
type AddBankAccountInput = { accountHolderName: string; accountNumber: string; confirmAccountNumber: string; ifsc: string };

export async function addPartnerBankAccount(userId: string, ownerKind: OwnerKind, input: AddBankAccountInput) {
  const accountNumber = input.accountNumber.replace(/\s/g, "");
  const confirm = input.confirmAccountNumber.replace(/\s/g, "");
  const ifsc = input.ifsc.trim().toUpperCase();
  const holder = input.accountHolderName.trim().replace(/\s+/g, " ");
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) return { ok: false as const, error: "Enter a valid 11-character IFSC code." };
  if (!/^\d{8,18}$/.test(accountNumber)) return { ok: false as const, error: "Enter a valid bank account number (8–18 digits)." };
  if (accountNumber !== confirm) return { ok: false as const, error: "Bank account numbers do not match." };
  if (holder.length < 2 || holder.length > 100) return { ok: false as const, error: "Enter the bank account holder name." };

  const user = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true, phone: true, phoneVerifiedAt: true } });
  if (!user) return { ok: false as const, error: "Your Climento account could not be found." };
  const phoneDigits = user.phone?.replace(/\D/g, "").slice(-10) ?? "";
  if (!user.phone || !user.phoneVerifiedAt || !/^\d{10}$/.test(phoneDigits)) return { ok: false as const, error: "Verify a valid 10-digit Indian mobile number in Climento before adding a payout bank account." };

  let owner: { id: string } | null = null;
  if (ownerKind === "PROVIDER") {
    owner = await prisma.provider.findUnique({ where: { userId }, select: { id: true } });
  } else {
    owner = await prisma.agency.findFirst({ where: { ownerId: userId, isActive: true }, select: { id: true } });
  }
  if (!owner) return { ok: false as const, error: "No eligible payout profile is linked to this account." };

  const where = ownerKind === "PROVIDER" ? { providerId: owner.id } : { agencyId: owner.id };
  const existing = await prisma.payoutAccount.findFirst({ where, select: { id: true } });
  if (existing) return { ok: false as const, error: "A payout bank account is already on file. Contact Climento support to change it securely." };

  try {
    const contact = await createRazorpayContact({
      name: user.name, email: user.email, contact: phoneDigits,
      referenceId: `CLM-${ownerKind}-${owner.id}`,
    });
    const fund = await createRazorpayBankFundAccount({ contactId: contact.id, name: holder, ifsc, accountNumber });
    const lastFour = accountNumber.slice(-4);
    const saved = await prisma.payoutAccount.create({
      data: {
        ...(ownerKind === "PROVIDER" ? { providerId: owner.id } : { agencyId: owner.id }),
        label: "Bank account", accountHolderName: holder,
        gatewayContactId: contact.id, gatewayFundAccountId: fund.id,
        maskedDestination: `Bank account •••• ${lastFour}`, ifsc, isDefault: true,
        verifiedAt: null,
      },
      select: { id: true },
    });
    await prisma.auditLog.create({
      data: { actorId: userId, action: "payout_account.submitted", entityType: "PayoutAccount", entityId: saved.id,
        metadata: { ownerKind, gatewayFundAccountId: fund.id, maskedDestination: `•••• ${lastFour}`, ifsc } },
    });
    return { ok: true as const };
  } catch (error) {
    console.error("[payout-account] RazorpayX fund account creation failed", error);
    return { ok: false as const, error: "We could not securely register this bank account with RazorpayX. Check the details and try again later, or contact Climento support." };
  }
}

export async function getPartnerPayoutAccounts(userId: string, ownerKind: OwnerKind) {
  const owner = ownerKind === "PROVIDER"
    ? await prisma.provider.findUnique({ where: { userId }, select: { id: true } })
    : await prisma.agency.findFirst({ where: { ownerId: userId, isActive: true }, select: { id: true } });
  if (!owner) return [];
  return prisma.payoutAccount.findMany({
    where: ownerKind === "PROVIDER" ? { providerId: owner.id } : { agencyId: owner.id },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    select: { id: true, label: true, maskedDestination: true, ifsc: true, verifiedAt: true, createdAt: true },
  });
}
