import { expect, test } from "@playwright/test";

test("new admin operations workspaces require an authenticated admin session", async ({ page }) => {
  for (const route of ["/admin/bookings", "/admin/providers", "/admin/notifications"]) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/login(?:\?|$)/);
  }
});
