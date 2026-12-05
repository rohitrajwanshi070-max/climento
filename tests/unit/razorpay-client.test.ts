import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function loadRazorpayClient() {
  vi.stubEnv("NODE_ENV", "test");
  vi.stubEnv("DATABASE_URL", "postgresql://test:test@localhost:5432/climento_test");
  vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_key");
  vi.stubEnv("RAZORPAY_KEY_SECRET", "test-secret");
  return import("@/lib/payments/razorpay");
}

describe("Razorpay API client", () => {
  it("applies a bounded timeout, server credentials and no-store caching to gateway requests", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({
      id: "order_test_123",
      amount: 25_000,
      currency: "INR",
      receipt: "CLM-TEST",
      status: "created",
    }), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    const { createRazorpayOrder } = await loadRazorpayClient();

    await createRazorpayOrder({ amount: 25_000, receipt: "CLM-TEST", bookingId: "booking_123" });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.razorpay.com/v1/orders");
    expect(init.cache).toBe("no-store");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect((init.signal as AbortSignal).aborted).toBe(false);
    expect((init.headers as Record<string, string>).Authorization).toMatch(/^Basic /);
    expect((init.headers as Record<string, string>).Authorization).not.toContain("test-secret");
    expect(JSON.parse(String(init.body))).toMatchObject({
      amount: 25_000,
      currency: "INR",
      notes: { climento_booking_id: "booking_123" },
    });
  });

  it("does not retry gateway mutations after an uncertain network failure", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("gateway timeout"));
    vi.stubGlobal("fetch", fetchMock);
    const { createRazorpayOrder } = await loadRazorpayClient();

    await expect(createRazorpayOrder({ amount: 25_000, receipt: "CLM-TEST", bookingId: "booking_123" }))
      .rejects.toThrow("gateway timeout");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
