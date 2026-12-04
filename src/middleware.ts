import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth/constants";
import { buildContentSecurityPolicy } from "@/lib/security/csp";

/**
 * Adds a fresh CSP nonce to every page request. Next.js reads the forwarded
 * Content-Security-Policy header and applies the nonce to its framework scripts.
 *
 * The cookie check is only an early navigation gate. Database session and role
 * validation remains mandatory in every protected page, server action and API.
 */
export function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const isProduction = process.env.NODE_ENV === "production";
  const csp = buildContentSecurityPolicy(nonce, isProduction);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const pathname = request.nextUrl.pathname;
  const protectedPrefixes = ["/customer", "/provider", "/agency", "/admin", "/account", "/messages", "/notifications", "/support"];
  // Invitation links are intentionally public: an invited person may need
  // to create an account before they can accept. The page validates the
  // high-entropy token and only grants membership after verified sign-in.
  const isPublicAgencyInvitation = pathname.startsWith("/agency/invitations/");
  const isProtectedPath = !isPublicAgencyInvitation && protectedPrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (isProtectedPath && !request.cookies.has(SESSION_COOKIE)) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search)}`;
    const response = NextResponse.redirect(url);
    response.headers.set("Content-Security-Policy", csp);
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    return response;
  }

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", csp);
  // Authenticated dashboards and auth flows can contain personal or financial
  // data. Never let browsers or intermediary caches store these responses.
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}

export const config = {
  // Keep nonce-based rendering on application/auth routes so public SEO pages
  // can retain static generation and caching until their CSP is separately tuned.
  matcher: [
    "/customer/:path*",
    "/provider/:path*",
    "/agency/:path*",
    "/admin/:path*",
    "/account/:path*",
    "/messages/:path*",
    "/notifications/:path*",
    "/support/:path*",
    "/login",
    "/register/:path*",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
  ],
};
