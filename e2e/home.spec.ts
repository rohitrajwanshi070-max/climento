import { expect, test } from "@playwright/test";

test("homepage shows the tagline and the search form", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Creative Professionals");
  await expect(page.getByRole("button", { name: "Find professionals" })).toBeVisible();
});

test("health endpoint answers", async ({ request }) => {
  const res = await request.get("/api/health");
  expect([200, 503]).toContain(res.status());
});
