import "server-only";

import { randomInt } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { hashToken } from "@/lib/auth/tokens";
import { sendSms } from "@/lib/notifications/channels";

const OTP_TTL_MS = 10 * 60 * 1000;
const PHONE_E164 = /^\+[1-9]\d{7,14}$/;

export async function requestPhoneVerification(userId: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { phone: true, phoneVerifiedAt: true } });
  if (!user?.phone || !PHONE_E164.test(user.phone)) return { ok: false, error: "Save a valid phone number in international format before requesting verification." };
  if (user.phoneVerifiedAt) return { ok: false, error: "This phone number is already verified." };
  await prisma.authToken.deleteMany({ where: { userId, type: "PHONE_VERIFICATION", usedAt: null } });
  const code = String(randomInt(100000, 1000000));
  const tokenHash = hashToken(userId + ":" + user.phone + ":" + code);
  const token = await prisma.authToken.create({
    data: { userId, type: "PHONE_VERIFICATION", targetPhone: user.phone, tokenHash, expiresAt: new Date(Date.now() + OTP_TTL_MS) },
    select: { id: true },
  });
  const result = await sendSms({ to: user.phone, text: "Your Climento verification code is " + code + ". It expires in 10 minutes. Do not share this code." });
  if (!result.delivered) {
    await prisma.authToken.delete({ where: { id: token.id } });
    return { ok: false, error: "We couldn't send an SMS verification code. Check the phone number or try again later." };
  }
  return { ok: true };
}

export async function confirmPhoneVerification(userId: string, code: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { phone: true } });
  if (!user?.phone || !PHONE_E164.test(user.phone)) return { ok: false, error: "Save a valid phone number before verifying it." };
  const verifiedPhone = user.phone;
  const tokenHash = hashToken(userId + ":" + verifiedPhone + ":" + code);
  const token = await prisma.authToken.findUnique({ where: { tokenHash } });
  if (!token || token.userId !== userId || token.type !== "PHONE_VERIFICATION" || token.targetPhone !== verifiedPhone || token.usedAt || token.expiresAt.getTime() <= Date.now()) {
    return { ok: false, error: "That verification code is invalid or expired. Request a new code." };
  }
  try {
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.authToken.updateMany({ where: { id: token.id, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
      if (claimed.count !== 1) throw new Error("PHONE_CODE_ALREADY_USED");
      const updated = await tx.user.updateMany({ where: { id: userId, phone: verifiedPhone }, data: { phoneVerifiedAt: new Date() } });
      if (updated.count !== 1) throw new Error("PHONE_NUMBER_CHANGED");
      await tx.auditLog.create({ data: { actorId: userId, action: "user.phone.verified", entityType: "User", entityId: userId, metadata: { phoneLastFour: verifiedPhone.slice(-4) } } });
    });
    return { ok: true };
  } catch {
    return { ok: false, error: "That code could not be verified. Request a new code and try again." };
  }
}
