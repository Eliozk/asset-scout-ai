import { baseSentryOptions } from "./sentry-options";

/**
 * Browser-side monitoring facade (single responsibility: load + talk to the
 * Sentry SDK). The SDK is imported lazily, after the page is idle, so it
 * never sits on the critical rendering path; calls made before then simply
 * wait for it. With no DSN configured nothing is ever downloaded.
 */
type SentryModule = typeof import("@sentry/nextjs");

const DSN = process.env.NEXT_PUBLIC_SENTRY_DSN;
// Both inlined at build time from SENTRY_DSN / VERCEL_ENV (see next.config.ts).
const ENVIRONMENT = process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT;
let sdk: Promise<SentryModule | null> | null = null;

function loadSdk(): Promise<SentryModule | null> {
  if (!baseSentryOptions(DSN, ENVIRONMENT).enabled) return Promise.resolve(null);
  sdk ??= import("@sentry/nextjs").then((Sentry) => {
    Sentry.init({
      ...baseSentryOptions(DSN, ENVIRONMENT),
      // Errors only: drop release-health session pings, which are sent on every page view.
      integrations: (defaults) => defaults.filter((integration) => integration.name !== "BrowserSession"),
      // Noise from browser extensions is not ours and would only burn the free quota.
      denyUrls: [/^chrome-extension:\/\//, /^moz-extension:\/\//, /^safari-(web-)?extension:\/\//],
    });
    return Sentry;
  });
  return sdk;
}

/** Starts monitoring once the browser is idle (falls back to a short timeout). */
export function startClientMonitoring(): void {
  if (typeof window === "undefined") return;
  const start = () => void loadSdk();
  if ("requestIdleCallback" in window) window.requestIdleCallback(start, { timeout: 4_000 });
  else setTimeout(start, 2_000);
}

export function captureClientError(error: unknown): void {
  void loadSdk().then((Sentry) => Sentry?.captureException(error));
}

export function captureClientMessage(message: string, extra: Record<string, unknown>): void {
  void loadSdk().then((Sentry) => Sentry?.captureMessage(message, { level: "error", tags: { area: "search" }, extra }));
}
