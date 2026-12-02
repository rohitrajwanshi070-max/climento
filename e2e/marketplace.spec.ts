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

  test("anonymous visitors are redirected away from customer dashboards", async ({ page }) => {
    await page.goto("/customer");
    await expect(page).toHaveURL(/\/login\?next=/);
    await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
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
