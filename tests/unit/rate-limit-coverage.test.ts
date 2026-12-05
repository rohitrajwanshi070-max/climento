import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const featureRoot = join(process.cwd(), "src", "features");

describe("server-action rate-limit coverage", () => {
  it("requires shared rate limiting in every feature action module", () => {
    const featureDirectories = readdirSync(featureRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);

    const actionFiles = featureDirectories
      .map((feature) => join(featureRoot, feature, "actions.ts"))
      .filter((file) => {
        try {
          readFileSync(file, "utf8");
          return true;
        } catch {
          return false;
        }
      });

    expect(actionFiles.length).toBeGreaterThan(0);

    for (const file of actionFiles) {
      const source = readFileSync(file, "utf8");
      expect(source, file).toMatch(/enforceSharedRateLimit/);
      expect(source, file).not.toMatch(/enforceRateLimit/);
    }
  });

  it("requires shared rate limiting on application API routes, except signed webhooks and secret-protected infrastructure routes", () => {
    const apiRoot = join(process.cwd(), "src", "app", "api");
    const routeFiles: string[] = [];

    const visit = (directory: string) => {
      for (const entry of readdirSync(directory, { withFileTypes: true })) {
        const entryPath = join(directory, entry.name);
        if (entry.isDirectory()) visit(entryPath);
        else if (entry.isFile() && entry.name === "route.ts") routeFiles.push(entryPath);
      }
    };

    visit(apiRoot);
    expect(routeFiles.length).toBeGreaterThan(0);

    const infrastructureExemptions = [
      join(apiRoot, "webhooks", "razorpay", "route.ts"),
      join(apiRoot, "cron", "notifications", "dispatch", "route.ts"),
      join(apiRoot, "cron", "subscriptions", "expire", "route.ts"),
      join(apiRoot, "cron", "dispute-evidence", "cleanup", "route.ts"),
      join(apiRoot, "cron", "verification-documents", "retention", "route.ts"),
      join(apiRoot, "health", "route.ts"),
      join(apiRoot, "health", "live", "route.ts"),
    ];

    for (const file of routeFiles) {
      if (infrastructureExemptions.includes(file)) continue;
      const source = readFileSync(file, "utf8");
      expect(source, file).toMatch(/enforceSharedRateLimit/);
    }

    const webhook = readFileSync(infrastructureExemptions[0]!, "utf8");
    expect(webhook).toMatch(/verifyRazorpayWebhookSignature/);
    for (const cronRoute of infrastructureExemptions.slice(1, 5)) {
      expect(readFileSync(cronRoute, "utf8"), cronRoute).toMatch(/CRON_SECRET/);
    }
  });

  it("keeps the synchronous limiter confined to the shared limiter adapter", () => {
    const source = readFileSync(join(process.cwd(), "src", "lib", "auth", "limits.ts"), "utf8");
    expect(source).toMatch(/export async function enforceSharedRateLimit/);
    expect(source).toMatch(/consumeSharedRateLimit/);
    expect(source).toMatch(/NODE_ENV !== "production"/);
  });
});
