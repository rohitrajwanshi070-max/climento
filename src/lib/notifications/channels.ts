import "server-only";

import { getEnv } from "@/lib/env";

export type ChannelSendResult = { delivered: boolean; providerMessageId?: string };

export async function sendSms(input: { to: string; text: string }): Promise<ChannelSendResult> {
  const env = getEnv();
  if (!env.TWILIO_ACCOUNT_SID || !env.TWILIO_AUTH_TOKEN || !env.TWILIO_FROM_NUMBER) {
    console.error("[notifications] SMS provider is not configured");
    return { delivered: false };
  }
  try {
    const body = new URLSearchParams({ From: env.TWILIO_FROM_NUMBER, To: input.to, Body: input.text.slice(0, 1500) });
    const credentials = Buffer.from(env.TWILIO_ACCOUNT_SID + ":" + env.TWILIO_AUTH_TOKEN).toString("base64");
    const response = await fetch("https://api.twilio.com/2010-04-01/Accounts/" + encodeURIComponent(env.TWILIO_ACCOUNT_SID) + "/Messages.json", {
      method: "POST",
      headers: { Authorization: "Basic " + credentials, "Content-Type": "application/x-www-form-urlencoded" },
      body, cache: "no-store", signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      console.error("[notifications] SMS provider rejected a delivery", { status: response.status });
      return { delivered: false };
    }
    const payload = await response.json() as { sid?: string };
    return { delivered: Boolean(payload.sid), providerMessageId: payload.sid };
  } catch (error) {
    console.error("[notifications] SMS provider request failed", error);
    return { delivered: false };
  }
}

export async function sendWhatsApp(input: { to: string; title: string; body: string }): Promise<ChannelSendResult> {
  const env = getEnv();
  if (!env.WHATSAPP_ACCESS_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID || !env.WHATSAPP_TEMPLATE_NAME) {
    console.error("[notifications] WhatsApp provider is not configured");
    return { delivered: false };
  }
  try {
    const response = await fetch("https://graph.facebook.com/v21.0/" + encodeURIComponent(env.WHATSAPP_PHONE_NUMBER_ID) + "/messages", {
      method: "POST",
      headers: { Authorization: "Bearer " + env.WHATSAPP_ACCESS_TOKEN, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp", recipient_type: "individual", to: input.to.replace(/^\+/, ""), type: "template",
        template: {
          name: env.WHATSAPP_TEMPLATE_NAME,
          language: { code: env.WHATSAPP_TEMPLATE_LANGUAGE ?? "en" },
          components: [{ type: "body", parameters: [
            { type: "text", text: input.title.slice(0, 120) },
            { type: "text", text: input.body.slice(0, 900) },
          ] }],
        },
      }),
      cache: "no-store", signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      console.error("[notifications] WhatsApp provider rejected a delivery", { status: response.status });
      return { delivered: false };
    }
    const payload = await response.json() as { messages?: Array<{ id?: string }> };
    const messageId = payload.messages?.[0]?.id;
    return { delivered: Boolean(messageId), providerMessageId: messageId };
  } catch (error) {
    console.error("[notifications] WhatsApp provider request failed", error);
    return { delivered: false };
  }
}
