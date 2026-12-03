import Link from "next/link";
import { Bell, Check, CheckCheck, Clock3 } from "lucide-react";
import { markAllNotificationsReadAction, markNotificationReadAction } from "@/features/notifications/actions";

type NotificationItem = {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  readAt: Date | null;
  createdAt: Date;
};

function formatDate(value: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(value);
}

export function NotificationsContent({
  notifications,
  unreadCount,
}: {
  notifications: NotificationItem[];
  unreadCount: number;
}) {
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
        {unreadCount > 0 ? (
          <form action={markAllNotificationsReadAction}>
            <button type="submit" className="inline-flex min-h-10 items-center gap-2 rounded-full bg-midnight px-4 text-sm font-bold text-white transition hover:bg-midnight-raised">
              <CheckCheck className="h-4 w-4" aria-hidden="true" /> Mark all as read
            </button>
          </form>
        ) : null}
      </section>

      {notifications.length ? (
        <div className="overflow-hidden rounded-[1.5rem] border border-midnight/10 bg-white">
          {notifications.map((item) => (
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
                  {item.link ? <Link href={item.link} className="inline-flex text-sm font-bold text-peach-deep hover:underline">View update</Link> : null}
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
          ))}
        </div>
      ) : (
        <section className="rounded-[1.5rem] border border-dashed border-midnight/20 bg-white px-6 py-14 text-center">
          <Bell className="mx-auto h-8 w-8 text-peach-deep" aria-hidden="true" />
          <h3 className="mt-4 font-display text-xl font-extrabold text-midnight">No notifications yet</h3>
          <p className="mt-2 text-sm text-slate-600">Booking requests and important account updates will appear here.</p>
        </section>
      )}
    </div>
  );
}
