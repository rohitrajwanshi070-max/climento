"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { formDataToObject, zodFieldErrors, type FormState } from "@/features/auth/form-state";
import { loadOlderMessagesSchema, sendBookingMessageSchema } from "./schemas";
import { loadOlderBookingMessages, sendBookingMessage } from "./service";

const CHAT_ROLES = ["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER"] as const;

export async function sendBookingMessageAction(_state: FormState, formData: FormData): Promise<FormState> {
  const { user } = await requireRole(CHAT_ROLES);
  try {
    await enforceSharedRateLimit("message", user.id);
  } catch (error) {
    if (error instanceof RateLimitedError) return { error: "You're sending messages too quickly. Please wait a moment." };
    console.error("[messaging] shared rate-limit service unavailable");
    return { error: "Messaging security checks are temporarily unavailable. Please try again shortly." };
  }
  const parsed = sendBookingMessageSchema.safeParse(formDataToObject(formData));
  if (!parsed.success) return { fieldErrors: zodFieldErrors(parsed.error) };
  const result = await sendBookingMessage(user.id, parsed.data);
  if (!result.ok) return { error: result.error };
  revalidatePath(`/messages/${parsed.data.bookingId}`);
  revalidatePath("/notifications");
  return { success: "Message sent." };
}

export async function loadOlderBookingMessagesAction(bookingId: string, beforeMessageId: string) {
  const { user } = await requireRole(CHAT_ROLES);
  const parsed = loadOlderMessagesSchema.safeParse({ bookingId, beforeMessageId });
  if (!parsed.success) return { messages: [], hasMore: false, error: "Invalid message history request." };
  const result = await loadOlderBookingMessages(user.id, parsed.data.bookingId, parsed.data.beforeMessageId);
  if (!result) return { messages: [], hasMore: false, error: "You do not have access to this conversation." };
  return result;
}
