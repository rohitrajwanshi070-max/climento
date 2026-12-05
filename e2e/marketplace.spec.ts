import { expect, test } from "@playwright/test";

const publicRoutes = [
  "/",
  "/explore",
  "/agencies",
  "/legal/terms",
  "/legal/privacy",
  "/legal/cancellation",
];

test.describe("public marketplace and legal pages", () => {
  for (const route of publicRoutes) {
    test(`renders ${route} successfully with baseline security headers`, async ({ request }) => {
      const response = await request.get(route);
      expect(response.status(), route).toBe(200);
      const headers = response.headers();
      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["x-frame-options"]).toBe("DENY");
      expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
      expect(headers["cross-origin-opener-policy"]).toBe("same-origin");
      expect(headers["origin-agent-cluster"]).toBe("?1");
      expect(headers["x-download-options"]).toBe("noopen");
    });
  }

  test("marketplace search pages expose usable labelled filters", async ({ page }) => {
    await page.goto("/explore");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByLabel("Keyword")).toBeVisible();
    await expect(page.getByLabel("State / UT")).toBeVisible();

    await page.goto("/agencies");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByLabel("Agency or service")).toBeVisible();
    await expect(page.getByLabel("District")).toBeVisible();
  });
});

test.describe("authentication and private route boundaries", () => {
  test("login page exposes accessible email, password and recovery controls", async ({ page }) => {
    const response = await page.goto("/login");
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(page.getByRole("link", { name: "Forgot your password?" })).toBeVisible();
    expect(response?.headers()["cache-control"]).toContain("no-store");
    expect(response?.headers()["content-security-policy"]).toContain("nonce-");
  });

  for (const route of [
    "/customer",
    "/provider",
    "/agency",
    "/admin",
    "/account",
    "/notifications",
    "/messages/booking-test-id",
    "/support",
  ]) {
    test(`anonymous access to ${route} is redirected and never cacheable`, async ({ request }) => {
      const response = await request.get(route, { maxRedirects: 0 });
      expect(response.status(), route).toBe(307);
      expect(response.headers().location).toContain("/login?next=");
      expect(response.headers()["cache-control"]).toContain("no-store");
      expect(response.headers()["content-security-policy"]).toContain("nonce-");
    });
  }

  test("redirect preserves a safe requested dashboard path", async ({ page }) => {
    await page.goto("/customer/bookings");
    await expect(page).toHaveURL(/\/login\?next=%2Fcustomer%2Fbookings/);
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
  });
});


  test("notification and dispute-evidence cron workers reject unauthenticated requests", async ({ request }) => {
    for (const route of [
      "/api/cron/notifications/dispatch",
      "/api/cron/dispute-evidence/cleanup",
    ]) {
      const response = await request.post(route, {
        headers: { "content-type": "application/json" },
        data: {},
      });
      expect(response.status(), route).toBe(401);
      expect(response.headers()["cache-control"]).toContain("no-store");
      expect(await response.json()).toMatchObject({ error: "Unauthorized" });
    }
  });


test.describe("cookie-authenticated mutation API boundaries", () => {
  const mutationRoutes = [
    "/api/payments/orders",
    "/api/payments/verify",
    "/api/disputes/evidence/upload-signature",
    "/api/disputes/evidence/complete-upload",
  ];

  for (const route of mutationRoutes) {
    test(`${route} rejects cross-origin requests before authentication`, async ({ request }) => {
      const response = await request.post(route, {
        headers: {
          origin: "https://attacker.invalid",
          "content-type": "application/json",
        },
        data: {},
      });
      expect(response.status(), route).toBe(403);
      await expect(response.json()).resolves.toMatchObject({ error: "Cross-origin request rejected." });
    });

    test(`${route} requires an authenticated same-origin session`, async ({ request }) => {
      const origin = process.env.E2E_BASE_URL ?? "http://localhost:3000";
      const response = await request.post(route, {
        headers: {
          origin,
          "content-type": "application/json",
        },
        data: {},
      });
      expect(response.status(), route).toBe(401);
      expect(response.headers()["cache-control"]).toContain("no-store");
    });
  }
});

test.describe("agency invitation token boundaries", () => {
  test("rejects malformed invitation tokens without exposing an invitation", async ({ request }) => {
    const response = await request.get("/agency/invitations/not-a-valid-token", { maxRedirects: 0 });
    expect(response.status()).toBe(404);
  });

  test("unknown well-formed invitation tokens show a generic unavailable state", async ({ page }) => {
    const token = "A".repeat(48);
    const response = await page.goto(`/agency/invitations/${token}`);
    expect(response?.status()).toBe(200);
    expect(response?.headers()["cache-control"]).toContain("no-store");
    await expect(page.getByRole("heading", { name: "Invitation unavailable" })).toBeVisible();
    await expect(page.getByText(/expired, been revoked or already used/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Accept agency invitation" })).toHaveCount(0);
  });

  for (const state of ["revoked", "expired"] as const) {
    test(`${state} invitations are unavailable and cannot be accepted`, async ({ page }, testInfo) => {
      const project = testInfo.project.name === "mobile" ? "mobile" : "desktop";
      const token = `e2e-agency-${state}-${project}-${"B".repeat(32)}`;
      const response = await page.goto(`/agency/invitations/${token}`);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { name: "Invitation unavailable" })).toBeVisible();
      await expect(page.getByRole("button", { name: "Accept agency invitation" })).toHaveCount(0);
    });
  }

  test("verified invited member sees the correct invitation and acceptance action", async ({ page, context }, testInfo) => {
    const project = testInfo.project.name === "mobile" ? "mobile" : "desktop";
    const email = `e2e-agency-member-${project}@climento.invalid`;
    const token = `e2e-agency-invite-${project}-${"A".repeat(32)}`;
    const sessionToken = `e2e-agency-session-${project}-${"S".repeat(32)}`;
    const baseUrl = process.env.E2E_BASE_URL ?? "http://localhost:3000";
    await context.addCookies([{
      name: "climento_session",
      value: sessionToken,
      url: baseUrl,
      httpOnly: true,
      sameSite: "Lax",
    }]);

    const response = await page.goto(`/agency/invitations/${token}`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Join an agency team" })).toBeVisible();
    await expect(page.getByText(email)).toBeVisible();
    await expect(page.getByRole("button", { name: "Accept agency invitation" })).toBeVisible();
    await page.getByRole("button", { name: "Accept agency invitation" }).click();
    // Wait for this form's actual Server Action result. A generic or empty
    // alert elsewhere in the dashboard shell is not an acceptance failure.
    await expect(
      page.getByRole("status").filter({ hasText: "You have joined the agency workspace" }),
    ).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("button", { name: "Accept agency invitation" })).toBeDisabled();

    // The same high-entropy token must not grant access a second time.
    const replay = await page.reload();
    expect(replay?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Invitation unavailable" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Accept agency invitation" })).toHaveCount(0);
  });
});

test.describe("search engine boundaries", () => {
  test("robots allows public discovery but disallows private workspaces", async ({ request }) => {
    const response = await request.get("/robots.txt");
    expect(response.status()).toBe(200);
    const body = await response.text();
    expect(body).toContain("Disallow: /admin/");
    expect(body).toContain("Disallow: /customer/");
    expect(body).toContain("Disallow: /provider/");
    expect(body).toContain("Disallow: /agency/");
    expect(body).toContain("Sitemap:");
  });

  test("sitemap remains valid and does not publish private dashboard URLs", async ({ request }) => {
    const response = await request.get("/sitemap.xml");
    expect(response.status()).toBe(200);
    const body = await response.text();
    expect(body).toContain("<urlset");
    expect(body).toContain("<loc>");
    expect(body).not.toContain("/customer/");
    expect(body).not.toContain("/provider/");
    expect(body).not.toContain("/agency/");
    expect(body).not.toContain("/admin/");
  });
});
