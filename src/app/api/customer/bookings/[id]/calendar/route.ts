import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function escapeIcs(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}
function utc(value: Date) {
  return value.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}
function filename(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48) || "climento-event";
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await assertSession(["CUSTOMER"]);
    await enforceSharedRateLimit("account", user.id);
    const { id } = await params;
    const booking = await prisma.booking.findFirst({
      where: { id, customer: { userId: user.id } },
      select: {
        reference: true, status: true, eventName: true, eventNotes: true,
        startAt: true, endAt: true, venueName: true, venueAddress: true,
        service: { select: { title: true } },
        provider: { select: { displayName: true } },
        agency: { select: { name: true } },
      },
    });
    if (!booking) return NextResponse.json({ error: "Booking not found." }, { status: 404 });
    if (["CANCELLED", "REJECTED"].includes(booking.status)) return NextResponse.json({ error: "Calendar files are unavailable for cancelled or rejected bookings." }, { status: 409 });

    const professional = booking.provider?.displayName ?? booking.agency?.name ?? "Climento professional";
    const title = booking.eventName?.trim() || booking.service.title;
    const location = [booking.venueName, booking.venueAddress].filter(Boolean).join(", ");
    const description = [
      `Climento booking: ${booking.reference}`,
      `Service: ${booking.service.title}`,
      `Professional: ${professional}`,
      booking.eventNotes ? `Requirements: ${booking.eventNotes}` : "",
    ].filter(Boolean).join("\n");
    const lines = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Climento//Booking Calendar//EN",
      "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT",
      `UID:${escapeIcs(booking.reference)}@climento`,
      `DTSTAMP:${utc(new Date())}`, `DTSTART:${utc(booking.startAt)}`, `DTEND:${utc(booking.endAt)}`,
      `SUMMARY:${escapeIcs(`Climento · ${title}`)}`,
      `DESCRIPTION:${escapeIcs(description)}`,
      ...(location ? [`LOCATION:${escapeIcs(location)}`] : []),
      `STATUS:${booking.status === "PENDING" ? "TENTATIVE" : "CONFIRMED"}`, "END:VEVENT", "END:VCALENDAR",
    ];
    return new NextResponse(lines.join("\r\n") + "\r\n", {
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename(title)}-climento.ics"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number((error as { status: number }).status) : 500;
    return NextResponse.json({ error: status === 401 ? "Sign in to download your calendar file." : "Unable to create calendar file." }, { status });
  }
}
