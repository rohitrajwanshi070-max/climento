import { expect, test } from "@playwright/test";

test("homepage shows the Climento hero, service search and account actions", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Every moment deserves a perfect frame");
  await expect(page.getByRole("button", { name: /Explore services/ }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Create a free account/ })).toBeVisible();
  await expect(page.getByRole("link", { name: /I'm a creative professional/ })).toBeVisible();
});

test("service catalogue opens from the main navigation", async ({ page }) => {
  await page.goto("/explore");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Explore creative services");
  await expect(page.getByRole("link", { name: "All services" })).toBeVisible();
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
