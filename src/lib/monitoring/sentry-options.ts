import type { ErrorEvent } from "@sentry/nextjs";

/**
 * Shared, privacy-first Sentry options for client, server and edge.
 * Error monitoring ONLY: no tracing, no Session Replay, no breadcrumbs
 * (they would record fetch URLs/console lines that can contain search
 * text), no default PII. Without a DSN the SDK stays fully disabled.
 */
export function baseSentryOptions(dsn: string | undefined, environment: string | undefined) {
  return {
    dsn,
    enabled: Boolean(dsn) && environment !== "development",
    environment: environment ?? "development",
    // SDK v11 replaced `sendDefaultPii` with `dataCollection`: collect no user
    // info (no IP inference -> no geo), cookies, headers, bodies or query params.
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false,
    },
    maxBreadcrumbs: 0,
    beforeSend: scrubEvent,
  };
}

const QUERY_STRING = /\?[^\s"'#)]*/g;

/** Removes query strings (where search text lives) from any URL-like text. */
export function stripQueryStrings(text: string): string {
  return text.replace(QUERY_STRING, "");
}

/** Drops request bodies/headers/cookies/user identity and strips query strings everywhere. Pure — unit tested. */
export function scrubEvent(event: ErrorEvent): ErrorEvent {
  // An explicit null IP tells Sentry's ingest not to infer one (and so no city-level geo).
  event.user = { ip_address: null };
  delete event.breadcrumbs;
  if (event.request) {
    event.request = { url: event.request.url ? stripQueryStrings(event.request.url) : undefined, method: event.request.method };
  }
  if (event.message) event.message = stripQueryStrings(event.message);
  for (const exception of event.exception?.values ?? []) {
    if (exception.value) exception.value = stripQueryStrings(exception.value);
  }
  if (event.transaction) event.transaction = stripQueryStrings(event.transaction);
  return event;
}
