import { captureClientMessage } from "./client-monitoring";

let reported = false;

/**
 * Reports a real search outage (EVERY source failed) once per page session,
 * so live-as-you-type retries can't burn the free Sentry quota. Sends only
 * the failing source ids — never the search text.
 */
export function reportSearchOutage(failedProviderIds: readonly string[]): void {
  if (reported) return;
  reported = true;
  captureClientMessage("Search outage: all sources failed", { failedProviderIds });
}
