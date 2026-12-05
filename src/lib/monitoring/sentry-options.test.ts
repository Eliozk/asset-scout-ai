import { describe, expect, it } from "vitest";
import type { ErrorEvent } from "@sentry/nextjs";
import { baseSentryOptions, scrubEvent, stripQueryStrings } from "./sentry-options";

describe("sentry privacy scrubbing", () => {
  it("strips query strings from URLs in text", () => {
    expect(stripQueryStrings("GET /api/providers/sketchfab?q=red%20dragon failed")).toBe("GET /api/providers/sketchfab failed");
  });

  it("removes user, breadcrumbs, request body/headers/cookies and query strings", () => {
    const event = {
      type: undefined,
      user: { ip_address: "1.2.3.4" },
      breadcrumbs: [{ message: "fetch /api?q=secret" }],
      contexts: { culture: { timezone: "Etc/Somewhere" } },
      message: "boom at /search?q=secret",
      request: { url: "https://x.app/?q=secret", method: "POST", data: "secret", headers: { a: "b" }, cookies: { c: "d" } },
      exception: { values: [{ type: "Error", value: "failed /api/query-understand?query=secret" }] },
    } as ErrorEvent;

    const scrubbed = scrubEvent(event);
    expect(JSON.stringify(scrubbed)).not.toContain("secret");
    expect(JSON.stringify(scrubbed)).not.toContain("1.2.3.4");
    expect(scrubbed.contexts).toEqual({});
    expect(scrubbed.request).toEqual({ url: "https://x.app/", method: "POST" });
    expect(scrubbed.user).toEqual({ ip_address: null }); // no IP is sent
  });

  it("stays disabled without a DSN and in development", () => {
    expect(baseSentryOptions(undefined, "preview").enabled).toBe(false);
    expect(baseSentryOptions("https://k@o.ingest.sentry.io/1", "development").enabled).toBe(false);
    expect(baseSentryOptions("https://k@o.ingest.sentry.io/1", "preview").enabled).toBe(true);
    expect(baseSentryOptions("https://k@o.ingest.sentry.io/1", "preview").dataCollection.userInfo).toBe(false);
  });
});
