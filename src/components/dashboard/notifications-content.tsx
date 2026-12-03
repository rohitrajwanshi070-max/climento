"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Bell, Check, CheckCheck, Clock3, Inbox } from "lucide-react";
import { clearReadNotificationsAction, markAllNotificationsReadAction, markNotificationReadAction } from "@/features/notifications/actions";

type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: Date | null;
  createdAt: Date;
};

type Filter = "ALL" | "UNREAD";

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(value);
}

function safeInternalLink(value: string | null): string | null {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  return value;
}

export function NotificationsContent({
  notifications,
  unreadCount,
}: {
  notifications: NotificationItem[];
  unreadCount: number;
}) {
  const [filter, setFilter] = useState<Filter>("ALL");
  const visibleNotifications = useMemo(
    () => filter === "UNREAD" ? notifications.filter((item) => !item.readAt) : notifications,
    [filter, notifications],
  );

  return (
    <div className="mt-10 space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-[1.5rem] border border-midnight/10 bg-white p-6">
        <div>
          <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Your updates</p>
          <h2 className="mt-2 font-display text-2xl font-extrabold text-midnight">Notifications</h2>
          <p className="mt-1 text-sm text-slate-600">
            {unreadCount ? `${unreadCount} unread update${unreadCount === 1 ? "" : "s"}` : "You are all caught up."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {unreadCount > 0 ? (
            <form action={markAllNotificationsReadAction}>
              <button type="submit" className="inline-flex min-h-10 items-center gap-2 rounded-full bg-midnight px-4 text-sm font-bold text-white transition hover:bg-midnight-raised">
                <CheckCheck className="h-4 w-4" aria-hidden="true" /> Mark all as read
              </button>
            </form>
          ) : null}
          {notifications.some((item) => item.readAt) ? (
            <form action={clearReadNotificationsAction}>
              <button type="submit" className="inline-flex min-h-10 items-center gap-2 rounded-full border border-midnight/15 bg-white px-4 text-sm font-bold text-slate-700 transition hover:bg-ivory">
                Clear read
              </button>
            </form>
          ) : null}
        </div>
      </section>

      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-midnight/10 bg-white p-1" aria-label="Filter notifications">
          <button
            type="button"
            aria-pressed={filter === "ALL"}
            onClick={() => setFilter("ALL")}
            className={`min-h-9 rounded-full px-4 text-sm font-bold transition ${filter === "ALL" ? "bg-midnight text-white" : "text-slate-600 hover:bg-ivory"}`}
          >
            All updates <span className="ml-1 opacity-75">{notifications.length}</span>
          </button>
          <button
            type="button"
            aria-pressed={filter === "UNREAD"}
            onClick={() => setFilter("UNREAD")}
            className={`min-h-9 rounded-full px-4 text-sm font-bold transition ${filter === "UNREAD" ? "bg-midnight text-white" : "text-slate-600 hover:bg-ivory"}`}
          >
            Unread <span className="ml-1 opacity-75">{unreadCount}</span>
          </button>
        </div>
        <p className="text-xs font-medium text-slate-500">Showing the latest {notifications.length} updates</p>
      </section>

      {visibleNotifications.length ? (
        <div className="overflow-hidden rounded-[1.5rem] border border-midnight/10 bg-white">
          {visibleNotifications.map((item) => {
            const link = safeInternalLink(item.link);
            return (
              <article key={item.id} className={`flex gap-4 border-b border-midnight/10 p-5 last:border-0 sm:p-6 ${item.readAt ? "" : "bg-peach/10"}`}>
                <span className="mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-ivory text-peach-deep">
                  <Bell className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-midnight">{item.title}</h3>
                    {!item.readAt ? <span className="rounded-full bg-peach/25 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-peach-deep">New</span> : null}
                  </div>
                  {item.body ? <p className="mt-1 text-sm leading-6 text-slate-600">{item.body}</p> : null}
                  <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500"><Clock3 className="h-3.5 w-3.5" aria-hidden="true" /> {formatDate(item.createdAt)}</p>
                  <div className="mt-3 flex flex-wrap items-center gap-4">
                    {link ? <Link href={link} className="inline-flex text-sm font-bold text-peach-deep hover:underline">View update</Link> : null}
                    {!item.readAt ? (
                      <form action={markNotificationReadAction}>
                        <input type="hidden" name="notificationId" value={item.id} />
                        <button type="submit" className="inline-flex min-h-8 items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-midnight">
                          <Check className="h-3.5 w-3.5" aria-hidden="true" /> Mark as read
                        </button>
                      </form>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <section className="rounded-[1.5rem] border border-dashed border-midnight/20 bg-white px-6 py-14 text-center">
          {filter === "UNREAD" ? <Inbox className="mx-auto h-8 w-8 text-peach-deep" aria-hidden="true" /> : <Bell className="mx-auto h-8 w-8 text-peach-deep" aria-hidden="true" />}
          <h3 className="mt-4 font-display text-xl font-extrabold text-midnight">
            {filter === "UNREAD" ? "No unread updates" : "No notifications yet"}
          </h3>
          <p className="mt-2 text-sm text-slate-600">
            {filter === "UNREAD" ? "You have read all the updates currently in your inbox." : "Booking requests and important account updates will appear here."}
          </p>
          {filter === "UNREAD" ? (
            <button type="button" onClick={() => setFilter("ALL")} className="mt-4 text-sm font-bold text-peach-deep hover:underline">View all updates</button>
          ) : null}
        </section>
      )}
    </div>
  );
}
