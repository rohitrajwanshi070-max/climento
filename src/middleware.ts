import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/constants";

/**
 * A quick first gate: visitors with no session cookie are sent to the login page before any dashboard code
 * runs. It cannot check the database (it runs on the edge), so it is NOT the security boundary. Every
 * dashboard layout, page and server action verifies the session and role again on the server.
 */
export function middleware(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = `?next=${encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search)}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/customer/:path*", "/provider/:path*", "/agency/:path*", "/admin/:path*", "/account/:path*"],
};
