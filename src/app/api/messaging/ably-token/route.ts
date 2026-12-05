import { NextResponse } from "next/server";
import { assertSession } from "@/lib/auth/guards";
import { enforceSharedRateLimit } from "@/lib/auth/limits";
import { RateLimitedError } from "@/lib/errors";
import { getBookingRealtimeChannel } from "@/features/messaging/service";
import { createBookingChatTokenRequest } from "@/features/messaging/ably";
import { isSameOriginRequest } from "@/lib/security/origin";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const CHAT_ROLES = ["CUSTOMER", "PROVIDER", "AGENCY_OWNER", "AGENCY_MEMBER"] as const;
const NO_STORE = { "Cache-Control": "private, no-store, max-age=0", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request) {
  if (!isSameOriginRequest(request)) {
    return NextResponse.json({ error: "Cross-origin request rejected." }, { status: 403, headers: NO_STORE });
  }

  try {
    const { user } = await assertSession(CHAT_ROLES);
    await enforceSharedRateLimit("ablyToken", user.id);

    const bookingId = new URL(request.url).searchParams.get("bookingId");
    if (!bookingId || bookingId.length > 64) {
      return NextResponse.json({ error: "A valid booking is required." }, { status: 400, headers: NO_STORE });
    }

    const channelName = await getBookingRealtimeChannel(user.id, bookingId);
    if (!channelName) {
      return NextResponse.json({ error: "You do not have access to this booking conversation." }, { status: 404, headers: NO_STORE });
    }

    const tokenRequest = createBookingChatTokenRequest(channelName, user.id);
    return NextResponse.json(tokenRequest, { headers: NO_STORE });
  } catch (error) {
    const status = error instanceof Error && "status" in error ? Number((error as { status: number }).status) : 500;
    if (error instanceof RateLimitedError) {
      return NextResponse.json({ error: "Please wait before reconnecting to chat." }, { status: 429, headers: NO_STORE });
    }
    if (status === 401) {
      return NextResponse.json({ error: "Sign in to continue." }, { status: 401, headers: NO_STORE });
    }
    if (status === 403) {
      return NextResponse.json({ error: "You do not have permission to use booking chat." }, { status: 403, headers: NO_STORE });
    }
    console.error("[messaging] Ably token request failed");
    return NextResponse.json({ error: "Real-time chat is temporarily unavailable." }, { status: 503, headers: NO_STORE });
  }
}
