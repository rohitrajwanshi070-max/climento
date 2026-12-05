/**
 * Content Security Policy for the Next.js app.
 * The nonce is generated per request in middleware and forwarded to Next.js
 * so framework-generated inline scripts receive the same nonce.
 */
export function buildContentSecurityPolicy(nonce: string, isProduction: boolean): string {
  const directives = [
    "default-src 'self'",
    `script-src 'self' https://checkout.razorpay.com 'nonce-${nonce}' 'strict-dynamic'${isProduction ? "" : " 'unsafe-eval'"}`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data: blob: https://res.cloudinary.com",
    "font-src 'self' data:",
    `connect-src 'self' https://api.cloudinary.com https://res.cloudinary.com https://api.razorpay.com https://rest.ably.io https://*.ably.io https://*.ably.net wss://*.ably.io wss://*.ably.net wss://*.ably-realtime.com${isProduction ? "" : " ws: wss:"}`,
    "media-src 'self' blob: https://res.cloudinary.com",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "frame-src https://api.razorpay.com https://checkout.razorpay.com https://*.razorpay.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isProduction ? ["upgrade-insecure-requests"] : []),
  ];
  return directives.join("; ");
}
