import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  // The CI database is a single shared disposable instance. Keep cross-project
  // authenticated mutations sequential to avoid test-only contention.
  workers: process.env.CI === "true" ? 1 : undefined,
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: process.env.CI === "true" ? "npm run start" : "npm run dev", url: "http://localhost:3000", reuseExistingServer: true, timeout: 120_000 },
});
