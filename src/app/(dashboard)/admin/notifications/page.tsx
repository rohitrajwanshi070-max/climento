import Link from "next/link";
import { Prisma } from "@prisma/client";
import { requireRole } from "@/lib/auth/guards";
import { prisma } from "@/lib/prisma";
import { retryNotificationDeliveryAction } from "./actions";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ q?: string; channel?: string; status?: string; page?: string }>;
const channels = ["EMAIL", "SMS", "WHATSAPP"] as const;
const statuses = ["QUEUED", "PROCESSING", "SENT", "FAILED", "SKIPPED"] as const;
const PAGE_SIZE = 25;

export default async function AdminNotificationsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole(["ADMIN", "SUPER_ADMIN"]);
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 100);
  const channel = channels.find((item) => item === params.channel);
  const status = statuses.find((item) => item === params.status);
  const requestedPage = Number.parseInt(params.page ?? "1", 10) || 1;
  const filters: Prisma.NotificationDeliveryWhereInput[] = [];
  if (channel) filters.push({ channel });
  if (status) filters.push({ status });
  if (query) filters.push({ notification: { is: { OR: [
    { title: { contains: query, mode: "insensitive" } },
    { user: { is: { name: { contains: query, mode: "insensitive" } } } },
    { user: { is: { email: { contains: query, mode: "insensitive" } } } },
    { user: { is: { phone: { contains: query } } } },
  ] } } });
  const where: Prisma.NotificationDeliveryWhereInput = {
    channel: { in: [...channels] },
    ...(filters.length ? { AND: filters } : {}),
  };
  const [total, counts] = await Promise.all([
    prisma.notificationDelivery.count({ where }),
    prisma.notificationDelivery.groupBy({
      where: { channel: { in: [...channels] } }, by: ["channel", "status"],
      _count: { _all: true },
    }),
  ]);
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pageCount, Math.max(1, requestedPage));
  const rows = await prisma.notificationDelivery.findMany({
    where, orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE,
    select: {
      id: true, channel: true, status: true, attempts: true, error: true, createdAt: true, sentAt: true,
      notification: { select: { title: true, user: { select: {
        name: true, email: true, phone: true, emailVerifiedAt: true, phoneVerifiedAt: true,
        smsNotificationsEnabled: true, whatsappNotificationsEnabled: true, status: true,
      } } } },
    },
  });
  const countFor = (selectedChannel: string, selectedStatus: string) =>
    counts.find((item) => item.channel === selectedChannel && item.status === selectedStatus)?._count._all ?? 0;
  const queryState = { ...(query ? { q: query } : {}), ...(channel ? { channel } : {}), ...(status ? { status } : {}) };
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <Link href="/admin" className="inline-flex min-h-10 items-center rounded-full border border-midnight/15 px-4 text-sm font-bold text-midnight hover:bg-ivory">Back to administration</Link>
      <p className="mt-6 text-xs font-extrabold uppercase tracking-[0.16em] text-peach-deep">Operations</p>
      <h1 className="mt-2 font-display text-3xl font-extrabold text-midnight">Notification delivery queue</h1>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">Review email, SMS and WhatsApp delivery attempts. Retrying a failed delivery queues it for the scheduled worker; it does not send immediately.</p>
      <section className="mt-6 grid gap-4 md:grid-cols-3">
        {channels.map((item) => <article key={item} className="rounded-2xl border border-midnight/10 bg-white p-4">
          <h2 className="font-bold text-midnight">{item}</h2>
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
            {statuses.map((itemStatus) => <p key={itemStatus} className="rounded-lg bg-ivory p-2 text-slate-600">{itemStatus}<strong className="block pt-1 text-lg text-midnight">{countFor(item, itemStatus).toLocaleString("en-IN")}</strong></p>)}
          </div>
        </article>)}
      </section>
      <form method="get" className="mt-8 grid gap-3 rounded-2xl border border-midnight/10 bg-white p-4 sm:grid-cols-[1fr_180px_180px_auto_auto]">
        <label className="sr-only" htmlFor="delivery-search">Search notification deliveries</label>
        <input id="delivery-search" name="q" defaultValue={query} placeholder="Search recipient, email, phone or title…" className="min-h-11 min-w-0 rounded-xl border border-midnight/15 px-4 text-sm text-midnight"/>
        <label className="sr-only" htmlFor="delivery-channel">Channel</label>
        <select id="delivery-channel" name="channel" defaultValue={channel ?? ""} className="min-h-11 rounded-xl border border-midnight/15 px-3 text-sm text-midnight">
          <option value="">All channels</option>{channels.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <label className="sr-only" htmlFor="delivery-status">Delivery status</label>
        <select id="delivery-status" name="status" defaultValue={status ?? ""} className="min-h-11 rounded-xl border border-midnight/15 px-3 text-sm text-midnight">
          <option value="">All statuses</option>{statuses.map((item) => <option key={item} value={item}>{item}</option>)}
        </select>
        <button type="submit" className="min-h-11 rounded-full bg-midnight px-5 text-sm font-bold text-white">Filter</button>
        <Link href="/admin/notifications" className="inline-flex min-h-11 items-center justify-center rounded-full border border-midnight/15 px-5 text-sm font-bold text-midnight">Clear</Link>
      </form>
      <p className="mt-4 text-sm text-slate-500">Showing {rows.length ? (page - 1) * PAGE_SIZE + 1 : 0}–{(page - 1) * PAGE_SIZE + rows.length} of {total.toLocaleString("en-IN")} matching deliveries.</p>
      <section className="mt-5 space-y-3">
        {rows.length ? rows.map((row) => {
          const recipient = row.notification.user;
          const destination = row.channel === "EMAIL" ? recipient.email : recipient.phone ? "••••" + recipient.phone.slice(-4) : "No phone";
          const eligible = recipient.status === "ACTIVE" && (row.channel === "EMAIL" ? Boolean(recipient.emailVerifiedAt) : row.channel === "SMS" ? Boolean(recipient.phoneVerifiedAt && recipient.smsNotificationsEnabled) : Boolean(recipient.phoneVerifiedAt && recipient.whatsappNotificationsEnabled));
          return <article key={row.id} className="rounded-2xl border border-midnight/10 bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0"><h2 className="font-bold text-midnight">{row.notification.title}</h2><p className="mt-1 text-sm text-slate-600">{recipient.name} · {destination}</p><p className="mt-1 text-xs text-slate-500">{row.channel} · Created {row.createdAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} · Attempts {row.attempts}{row.sentAt ? " · Sent " + row.sentAt.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }) : ""}</p>{row.error ? <p className="mt-2 break-words text-xs text-rose-700">{row.error}</p> : null}{!eligible ? <p className="mt-2 text-xs font-semibold text-amber-700">Recipient is not currently eligible for this channel.</p> : null}</div>
              <div className="flex items-center gap-3"><span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">{row.status}</span>{row.status === "FAILED" && row.attempts < 5 && eligible ? <form action={retryNotificationDeliveryAction}><input type="hidden" name="deliveryId" value={row.id}/><button type="submit" className="rounded-full bg-midnight px-4 py-2 text-xs font-bold text-white hover:bg-midnight/90">Queue retry</button></form> : null}</div>
            </div>
          </article>;
        }) : <p className="rounded-2xl border border-dashed border-midnight/20 p-8 text-center text-sm text-slate-500">No notification deliveries match these filters.</p>}
      </section>
      {pageCount > 1 ? <nav aria-label="Notification delivery pages" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-midnight/10 bg-white p-4">
        <p className="text-sm text-slate-600">Page {page} of {pageCount}</p>
        <div className="flex gap-2">
          {page > 1 ? <Link href={{ pathname: "/admin/notifications", query: { ...queryState, page: String(page - 1) } }} className="inline-flex min-h-10 items-center rounded-full border border-midnight/15 px-4 text-sm font-bold text-midnight hover:bg-ivory">Previous</Link> : null}
          {page < pageCount ? <Link href={{ pathname: "/admin/notifications", query: { ...queryState, page: String(page + 1) } }} className="inline-flex min-h-10 items-center rounded-full bg-midnight px-4 text-sm font-bold text-white hover:bg-midnight-raised">Next</Link> : null}
        </div>
      </nav> : null}
    </main>
  );
}
