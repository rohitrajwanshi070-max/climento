import { expect, test } from "@playwright/test";

test("private upload, download and billing endpoints reject unauthenticated users", async ({ request }) => {
  const privateReads = [
    "/api/messaging/attachments/not-a-real-id/download",
    "/api/verification/documents/not-a-real-id/download",
  ];
  for (const url of privateReads) {
    const response = await request.get(url);
    expect([401, 403, 404]).toContain(response.status());
  }

  const protectedPosts = [
    "/api/messaging/attachments/upload-signature",
    "/api/messaging/attachments/complete-upload",
    "/api/verification/documents/upload-signature",
    "/api/verification/documents/complete-upload",
    "/api/subscriptions/checkout",
    "/api/subscriptions/verify",
  ];
  for (const url of protectedPosts) {
    const response = await request.post(url, { data: {} });
    expect([401, 403]).toContain(response.status());
  }
});

test("private attachment and identity document URLs are not public static assets", async ({ request }) => {
  for (const url of ["/api/messaging/attachments/not-a-real-id/download", "/api/verification/documents/not-a-real-id/download"]) {
    const response = await request.get(url);
    expect(response.headers()["cache-control"] ?? "").toContain("no-store");
    expect(response.status()).not.toBe(200);
  }
});
