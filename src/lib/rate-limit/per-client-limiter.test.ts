import { describe, expect, it } from "vitest";
import { clientKeyFromHeaders, createPerClientLimiter } from "./per-client-limiter";

describe("createPerClientLimiter", () => {
  it("limits one client without affecting another, and resets after the window", () => {
    let time = 0;
    const limiter = createPerClientLimiter({ limit: 2, windowMs: 1_000, maxClients: 10, now: () => time });
    expect([limiter.isLimited("a"), limiter.isLimited("a"), limiter.isLimited("a")]).toEqual([false, false, true]);
    expect(limiter.isLimited("b")).toBe(false);
    time = 1_000;
    expect(limiter.isLimited("a")).toBe(false);
  });

  it("stays bounded by evicting the oldest client", () => {
    const limiter = createPerClientLimiter({ limit: 1, windowMs: 60_000, maxClients: 2, now: () => 0 });
    limiter.isLimited("a");
    limiter.isLimited("a");
    limiter.isLimited("b");
    limiter.isLimited("c"); // evicts "a"
    expect(limiter.isLimited("a")).toBe(false);
  });
});

describe("clientKeyFromHeaders", () => {
  it("uses the first forwarded hop, then x-real-ip, then a shared bucket", () => {
    expect(clientKeyFromHeaders(new Headers({ "x-forwarded-for": "1.1.1.1, 2.2.2.2" }))).toBe("1.1.1.1");
    expect(clientKeyFromHeaders(new Headers({ "x-real-ip": "3.3.3.3" }))).toBe("3.3.3.3");
    expect(clientKeyFromHeaders(new Headers())).toBe("unknown");
  });
});
