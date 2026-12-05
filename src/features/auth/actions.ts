"use server";

import { redirect } from "next/navigation";
import { requireRole, requireUser } from "@/lib/auth/guards";
import { enforceSharedRateLimit, type LimiterName } from "@/lib/auth/limits";
import { safeNextPath } from "@/lib/auth/redirect";
import { getRequestMeta } from "@/lib/auth/request";
import { createSession, destroyCurrentSession, revokeOtherSessions } from "@/lib/auth/session";
import { RateLimitedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { requestPhoneVerification, confirmPhoneVerification } from "./phone-verification";
import { phoneVerificationCodeSchema } from "./phone-verification-schemas";
import { revalidatePath } from "next/cache";
import { dashboardPathFor } from "@/lib/permissions";
import { echoValues, formDataToObject, zodFieldErrors, type FormState } from "./form-state";
import {
  agencyMemberRegisterSchema,
  agencyRegisterSchema,
  changePasswordSchema,
  customerRegisterSchema,
  forgotPasswordSchema,
  loginSchema,
  profileSchema,
  providerRegisterSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from "./schemas";
import {
  authenticate,
  changePassword,
  registerAgency,
  registerAgencyMember,
  registerCustomer,
  registerProvider,
  requestPasswordReset,
  resendVerification,
  resetPassword,
  updateProfile,
  verifyEmail,
  type Failure,
} from "./service";

/* Every action here checks its own input, rate limit and permission. Page-level checks do not protect actions. */

async function limitMessage(checks: ReadonlyArray<readonly [LimiterName, string]>): Promise<string | null> {
  try {
    for (const [name, key] of checks) await enforceSharedRateLimit(name, key);
    return null;
  } catch (error) {
    if (error instanceof RateLimitedError) {
      const minutes = Math.max(1, Math.ceil(error.retryAfterSeconds / 60));
      return `Too many attempts. Please try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
    }
    // Fail closed without exposing Redis/network diagnostics to the browser.
    console.error("[auth] shared rate-limit service unavailable");
    return "Security checks are temporarily unavailable. Please try again shortly.";
  }
}

function failureState(failure: Failure, formData: FormData): FormState {
  return failure.field
    ? { fieldErrors: { [failure.field]: failure.error }, values: echoValues(formData) }
    : { error: failure.error, values: echoValues(formData) };
}

/* ------------------------------ sign in / out ------------------------------ */

export async function loginAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: echoValues(formData) };

  const { email, password, next } = parsed.data;
  const meta = await getRequestMeta();
  const limited = await limitMessage([
    ["loginIp", meta.ip],
    ["loginEmail", email],
  ]);
  if (limited) return { error: limited, values: echoValues(formData) };

  const result = await authenticate(email, password);
  if (!result.ok) {
    const error =
      result.reason === "locked"
        ? "Too many wrong passwords. This account is locked for 15 minutes. You can reset your password instead."
        : result.reason === "disabled"
          ? "This account is not active. Contact support if you think this is a mistake."
          : "Email or password is not correct.";
    return { error, values: echoValues(formData) };
  }

  await createSession(result.user.id, meta);
  redirect(safeNextPath(next, dashboardPathFor(result.user.role)));
}

export async function logoutAction(): Promise<void> {
  await destroyCurrentSession();
  redirect("/");
}

/* ------------------------------ registration ------------------------------ */

export async function registerCustomerAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = customerRegisterSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: echoValues(formData) };

  const meta = await getRequestMeta();
  const limited = await limitMessage([["register", meta.ip]]);
  if (limited) return { error: limited, values: echoValues(formData) };

  const { name, email, phone, password } = parsed.data;
  const result = await registerCustomer({ name, email, phone, password });
  if (!result.ok) return failureState(result, formData);

  await createSession(result.userId, meta);
  redirect(dashboardPathFor("CUSTOMER"));
}

export async function registerProviderAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = providerRegisterSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: echoValues(formData) };

  const meta = await getRequestMeta();
  const limited = await limitMessage([["register", meta.ip]]);
  if (limited) return { error: limited, values: echoValues(formData) };

  const { name, email, phone, password, displayName, type } = parsed.data;
  const result = await registerProvider({ name, email, phone, password, displayName, type });
  if (!result.ok) return failureState(result, formData);

  await createSession(result.userId, meta);
  redirect(dashboardPathFor("PROVIDER"));
}

export async function registerAgencyMemberAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = agencyMemberRegisterSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: echoValues(formData) };

  const meta = await getRequestMeta();
  const limited = await limitMessage([["register", meta.ip]]);
  if (limited) return { error: limited, values: echoValues(formData) };

  const { name, email, phone, password } = parsed.data;
  const result = await registerAgencyMember({ name, email, phone, password });
  if (!result.ok) return failureState(result, formData);

  await createSession(result.userId, meta);
  redirect(dashboardPathFor("AGENCY_MEMBER"));
}

export async function registerAgencyAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = agencyRegisterSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: echoValues(formData) };

  const meta = await getRequestMeta();
  const limited = await limitMessage([["register", meta.ip]]);
  if (limited) return { error: limited, values: echoValues(formData) };

  const { name, email, phone, password, agencyName } = parsed.data;
  const result = await registerAgency({ name, email, phone, password, agencyName });
  if (!result.ok) return failureState(result, formData);

  await createSession(result.userId, meta);
  redirect(dashboardPathFor("AGENCY_OWNER"));
}

/* ----------------------- email verification and reset ----------------------- */

export async function verifyEmailAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = verifyEmailSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { error: "This verification link is not valid. Request a new one from your account page." };

  const result = await verifyEmail(parsed.data.token);
  if (!result.ok) return { error: result.error };
  return { success: "Your email address is verified. Thank you." };
}

export async function forgotPasswordAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = forgotPasswordSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: echoValues(formData) };

  const meta = await getRequestMeta();
  const limited = await limitMessage([
    ["passwordReset", meta.ip],
    ["passwordReset", parsed.data.email],
  ]);
  if (limited) return { error: limited, values: echoValues(formData) };

  await requestPasswordReset(parsed.data.email);
  // The same answer whether or not the email has an account.
  return { success: "If an account exists for that email, we have sent a link to reset the password. It works for 1 hour." };
}

export async function resetPasswordAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetPasswordSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) {
    const fieldErrors = zodFieldErrors(parsed.error);
    return fieldErrors.token
      ? { error: "This reset link is not valid. Request a new one." }
      : { fieldErrors, values: {} };
  }

  const meta = await getRequestMeta();
  const limited = await limitMessage([["passwordReset", meta.ip]]);
  if (limited) return { error: limited };

  const result = await resetPassword(parsed.data.token, parsed.data.password);
  if (!result.ok) return { error: result.error };
  redirect("/login?reset=1");
}

/* ----------------------------- account settings ----------------------------- */

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- useActionState always passes (state, formData)
export async function resendVerificationAction(_previous: FormState, _formData: FormData): Promise<FormState> {
  const { user } = await requireUser("/account");
  const limited = await limitMessage([["verificationEmail", user.id]]);
  if (limited) return { error: limited };

  const result = await resendVerification(user.id);
  if (!result.ok) return { error: result.error };
  return {
    success: result.emailSent
      ? "We sent a new verification link to your email."
      : "We could not send the email right now. Please try again later.",
  };
}

export async function updateProfileAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireUser("/account");
  const parsed = profileSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error), values: echoValues(formData) };

  const limited = await limitMessage([["account", user.id]]);
  if (limited) return { error: limited, values: echoValues(formData) };

  const result = await updateProfile(user.id, parsed.data);
  if (!result.ok) return failureState(result, formData);
  return { success: "Your details are saved.", values: echoValues(formData) };
}

export async function changePasswordAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const session = await requireUser("/account");
  const parsed = changePasswordSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };

  const limited = await limitMessage([["account", session.user.id]]);
  if (limited) return { error: limited };

  const result = await changePassword(session.user.id, parsed.data.currentPassword, parsed.data.password);
  if (!result.ok) return failureState(result, formData);

  // A password change signs the person out of every other browser.
  await revokeOtherSessions(session.user.id, session.sessionId);
  return { success: "Password changed. You were signed out of your other devices." };
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- useActionState always passes (state, formData)
export async function signOutOtherDevicesAction(_previous: FormState, _formData: FormData): Promise<FormState> {
  const session = await requireUser("/account");
  await revokeOtherSessions(session.user.id, session.sessionId);
  return { success: "You were signed out of all other devices." };
}


export async function updateCustomerMarketingPreferencesAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(["CUSTOMER"]);
  const limited = await limitMessage([["account", user.id]]);
  if (limited) return { error: limited };
  const marketingOptIn = formData.get("marketingOptIn") === "on";
  const updated = await prisma.customer.updateMany({ where: { userId: user.id }, data: { marketingOptIn } });
  if (updated.count !== 1) return { error: "Your customer profile could not be updated. Please contact support." };
  revalidatePath("/account");
  return { success: marketingOptIn ? "Product and offer updates enabled." : "Product and offer updates disabled." };
}


export async function requestPhoneVerificationAction(_previous: FormState, _formData: FormData): Promise<FormState> {
  const { user } = await requireUser("/account");
  const limited = await limitMessage([["verificationEmail", user.id]]);
  if (limited) return { error: limited };
  const result = await requestPhoneVerification(user.id);
  if (!result.ok) return { error: result.error };
  return { success: "A verification code was sent to your phone. It expires in 10 minutes." };
}

export async function confirmPhoneVerificationAction(_previous: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireUser("/account");
  const limited = await limitMessage([["verificationEmail", user.id]]);
  if (limited) return { error: limited };
  const parsed = phoneVerificationCodeSchema.safeParse({ code: formData.get("code") });
  if (!parsed.success) return { fieldErrors: { code: parsed.error.issues[0]?.message ?? "Enter the 6-digit code." } };
  const result = await confirmPhoneVerification(user.id, parsed.data.code);
  if (!result.ok) return { error: result.error };
  revalidatePath("/account");
  return { success: "Your phone number is verified." };
}
