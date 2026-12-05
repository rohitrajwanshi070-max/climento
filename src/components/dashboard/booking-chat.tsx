"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useActionState } from "react";
import { ArrowLeft, MessageCircle, Send } from "lucide-react";
import { FormAlert } from "@/components/auth/form-controls";
import { initialFormState } from "@/features/auth/form-state";
import { sendBookingMessageAction, loadOlderBookingMessagesAction, editBookingMessageAction, deleteBookingMessageAction } from "@/features/messaging/actions";

declare global {
  interface Window {
    Ably?: {
      Realtime: new (options: { authUrl: string }) => {
        channels: {
          get(name: string): {
            subscribe(callback: (message: { data?: unknown }) => void): void;
            unsubscribe(): void;
          };
        };
        close(): void;
      };
    };
  }
}

type ChatMessage = { id: string; body: string; createdAt: Date; editedAt?: Date | null; deletedAt?: Date | null; senderId: string; sender: { name: string } };
type ChatData = {
  booking: { id: string; reference: string; eventName: string | null; serviceTitle: string; customerName: string; professionalName: string };
  currentUserId: string;
  channelName: string;
  readBy: string[];
  messages: ChatMessage[];
  hasMore: boolean;
};

function timeLabel(value: Date) {
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }).format(new Date(value));
}

export function BookingChat({ data, backHref, nonce }: { data: ChatData; backHref: string; nonce?: string }) {
  const [state, action, isSending] = useActionState(sendBookingMessageAction, initialFormState);
  const [messages, setMessages] = useState(data.messages);
  const [hasMore, setHasMore] = useState(data.hasMore);
  const [ablyReady, setAblyReady] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [loadingOlder, startLoadingOlder] = useTransition();
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
      router.refresh();
    }
  }, [state, router]);

  useEffect(() => {
    const refreshConversation = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const interval = window.setInterval(refreshConversation, 30000);
    document.addEventListener("visibilitychange", refreshConversation);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refreshConversation);
    };
  }, [router]);

  useEffect(() => {
    setMessages(data.messages);
    setHasMore(data.hasMore);
  }, [data.messages, data.hasMore]);

  useEffect(() => {
    if (!ablyReady || !window.Ably) return;
    const client = new window.Ably.Realtime({
      authUrl: `/api/messaging/ably-token?bookingId=${encodeURIComponent(data.booking.id)}`,
    });
    const channel = client.channels.get(data.channelName);
    channel.subscribe((message) => {
      const signal = message.data && typeof message.data === "object"
        ? message.data as { senderId?: string; readerId?: string }
        : {};
      if (signal.senderId === data.currentUserId || signal.readerId === data.currentUserId) return;
      router.refresh();
    });
    return () => {
      channel.unsubscribe();
      client.close();
    };
  }, [ablyReady, data.booking.id, data.channelName, data.currentUserId, router]);

  async function loadOlder() {
    const oldest = messages[0];
    if (!oldest) return;
    setHistoryError("");
    startLoadingOlder(async () => {
      const result = await loadOlderBookingMessagesAction(data.booking.id, oldest.id);
      if ("error" in result && result.error) {
        setHistoryError(result.error);
        return;
      }
      setMessages((current) => [...result.messages, ...current]);
      setHasMore(result.hasMore);
    });
  }

  return (
    <>
      <Script
        src="https://cdn.ably.com/lib/ably.min-2.js"
        strategy="afterInteractive"
        nonce={nonce}
        onReady={() => setAblyReady(true)}
      />
      <div className="mt-8 space-y-5">
      <Link href={backHref} className="inline-flex items-center gap-2 text-sm font-bold text-midnight hover:text-peach-deep">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to booking
      </Link>
      <section className="overflow-hidden rounded-[1.6rem] border border-midnight/10 bg-white shadow-[0_12px_36px_rgba(16,28,44,0.04)]">
        <header className="border-b border-midnight/10 bg-ivory/70 p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-peach-deep"><MessageCircle className="h-5 w-5" /></span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-peach-deep">Booking {data.booking.reference}</p>
              <h2 className="mt-1 truncate font-display text-lg font-extrabold text-midnight">{data.booking.eventName || data.booking.serviceTitle}</h2>
              <p className="mt-1 text-xs text-slate-600">{data.booking.customerName} · {data.booking.professionalName}</p>
            </div>
          </div>
          <p className="mt-3 text-sm text-slate-600">Use this private conversation to coordinate details for this booking. Only the customer and the assigned professional or agency contacts can access it.</p>
        </header>

        <div className="max-h-[58vh] min-h-64 space-y-3 overflow-y-auto bg-slate-50/70 p-4 sm:p-6">
          {hasMore ? <div className="text-center"><button type="button" onClick={loadOlder} disabled={loadingOlder} className="rounded-full border border-midnight/15 bg-white px-4 py-2 text-xs font-bold text-midnight disabled:opacity-50">{loadingOlder ? "Loading..." : "Load older messages"}</button></div> : null}
          {historyError ? <p className="text-center text-xs text-rose-700">{historyError}</p> : null}
          {messages.length ? messages.map((message) => {
            const own = message.senderId === data.currentUserId;
            const latestOwnMessage = own && !messages.some((candidate) => candidate.senderId === data.currentUserId && new Date(candidate.createdAt).getTime() > new Date(message.createdAt).getTime());
            return (
              <div key={message.id} className={`flex ${own ? "justify-end" : "justify-start"}`}>
                <div className="max-w-[88%] sm:max-w-[75%]">
                  <article className={`rounded-2xl px-4 py-3 shadow-sm ${own ? "rounded-br-md bg-midnight text-white" : "rounded-bl-md border border-midnight/10 bg-white text-midnight"}`}>
                    <p className={`text-[11px] font-bold ${own ? "text-white/70" : "text-peach-deep"}`}>{own ? "You" : message.sender.name}</p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6">{message.body}</p>\n                    {own && !message.deletedAt && Date.now() - new Date(message.createdAt).getTime() <= 15 * 60 * 1000 ? <div className="mt-2 flex justify-end gap-3 text-[10px]"><button type="button" className={own ? "text-white/70 underline" : "text-slate-500 underline"} onClick={async () => { const body = window.prompt("Edit your message", message.body); if (body === null || body.trim() === message.body) return; const result = await editBookingMessageAction(message.id, body); if (!result.ok) window.alert(result.error); else router.refresh(); }}>Edit</button><button type="button" className={own ? "text-white/70 underline" : "text-slate-500 underline"} onClick={async () => { if (!window.confirm("Delete this message? The deletion will remain visible in the conversation.")) return; const result = await deleteBookingMessageAction(message.id); if (!result.ok) window.alert(result.error); else router.refresh(); }}>Delete</button></div> : null}\n                    {message.editedAt && !message.deletedAt ? <p className={`mt-1 text-right text-[10px] ${own ? "text-white/50" : "text-slate-400"}`}>Edited</p> : null}
                    <p className={`mt-2 text-right text-[10px] ${own ? "text-white/60" : "text-slate-400"}`}>{timeLabel(message.createdAt)}</p>
                  </article>
                  {latestOwnMessage ? <p className="mt-1 text-right text-[10px] text-slate-500">{data.readBy.length ? `Seen by ${data.readBy.join(", ")}` : "Sent"}</p> : null}
                </div>
              </div>
            );
          }) : <div className="flex min-h-52 flex-col items-center justify-center text-center"><MessageCircle className="h-8 w-8 text-slate-300" /><p className="mt-3 text-sm font-semibold text-midnight">Start the conversation</p><p className="mt-1 text-xs text-slate-500">Send a message about your booking details.</p></div>}
        </div>

        <div className="border-t border-midnight/10 bg-white p-4 sm:p-5">
          {state.error ? <div className="mb-3"><FormAlert tone="error">{state.error}</FormAlert></div> : null}
          {state.fieldErrors?.body ? <p className="mb-2 text-xs text-rose-700">{state.fieldErrors.body}</p> : null}
          <form ref={formRef} action={action} className="flex items-end gap-2">
            <input type="hidden" name="bookingId" value={data.booking.id} />
            <label className="sr-only" htmlFor="booking-chat-message">Your message</label>
            <textarea id="booking-chat-message" name="body" required maxLength={4000} rows={2} placeholder="Write a message..." className="min-h-12 min-w-0 flex-1 resize-y rounded-2xl border border-midnight/15 bg-white px-4 py-3 text-sm text-midnight outline-none transition focus:border-peach-deep focus:ring-2 focus:ring-peach/30" />
            <button type="submit" className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full bg-midnight px-5 text-sm font-bold text-white transition hover:bg-midnight/90 disabled:cursor-not-allowed disabled:opacity-50" disabled={isSending} aria-busy={isSending}><Send className="mr-2 inline h-4 w-4" />{isSending ? "Sending..." : "Send"}</button>
          </form>
          <p className="mt-2 text-[11px] text-slate-400">Maximum 4,000 characters per message. Messages can be edited or deleted for 15 minutes; deletions remain in the conversation record.</p>
        </div>
      </section>
      </div>
    </>
  );
}
