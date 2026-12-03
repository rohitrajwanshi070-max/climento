import { expect, test } from "@playwright/test";

test("homepage shows the current marketplace proposition, service search and account actions", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Find the talent behind your best moments");
  await expect(page.getByRole("search").getByRole("button", { name: /Explore services/ })).toBeVisible();
  await expect(page.locator("#main").getByRole("link", { name: "Get started" })).toBeVisible();
  await expect(page.locator("#main").getByRole("link", { name: "Join as a professional" })).toBeVisible();
});

test("service catalogue opens from the main navigation", async ({ page }) => {
  await page.goto("/explore");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Find your creative professional");
  await expect(page.getByRole("link", { name: "All services", exact: true })).toBeVisible();
});

test("health endpoint answers", async ({ request }) => {
  const res = await request.get("/api/health");
  expect([200, 503]).toContain(res.status());
});

test("liveness endpoint stays independent of database readiness", async ({ request }) => {
  const res = await request.get("/api/health/live");
  expect(res.status()).toBe(200);
  await expect(res.json()).resolves.toEqual({ status: "ok" });
  expect(res.headers()["cache-control"]).toContain("no-store");
  expect(res.headers()["x-content-type-options"]).toBe("nosniff");
});
