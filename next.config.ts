import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

/**
 * Content-Security-Policy is shipped REPORT-ONLY and on Preview deployments
 * only: violations are reported to the browser console (nothing is blocked)
 * so the allow-list can be validated against real searches before anyone
 * enforces it. Production gets no CSP header until that validation is done
 * and explicitly approved. Sources, by reason:
 * - 'wasm-unsafe-eval' + blob: workers: the local semantic model
 *   (@huggingface/transformers -> onnxruntime-web WASM), whose runtime files
 *   come from cdn.jsdelivr.net and whose weights come from Hugging Face.
 * - 'unsafe-inline' scripts/styles: Next.js inline bootstrap scripts (no nonce
 *   pipeline yet) — the main gap before enforcement would be meaningful for XSS.
 * - vercel.live: the Preview-only Vercel toolbar.
 */
const REMOTE_IMAGE_PATTERNS = [
  { protocol: "https", hostname: "cdn.polyhaven.com" },
  { protocol: "https", hostname: "media.sketchfab.com" },
  { protocol: "https", hostname: "kenney.nl" },
  { protocol: "https", hostname: "cdn.pixabay.com" },
  { protocol: "https", hostname: "pixabay.com", pathname: "/get/**" },
  { protocol: "https", hostname: "acg-media.struffelproductions.com" },
  { protocol: "https", hostname: "upload.wikimedia.org" },
  { protocol: "https", hostname: "images-assets.nasa.gov" },
  { protocol: "https", hostname: "api.openverse.org" },
] as const;

const imageHosts = REMOTE_IMAGE_PATTERNS.map(({ hostname }) => `https://${hostname}`).join(" ");

const previewCspReportOnly = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net https://www.clarity.ms https://*.clarity.ms https://vercel.live",
  "worker-src 'self' blob:",
  "connect-src 'self' https://cdn.jsdelivr.net https://huggingface.co https://*.huggingface.co https://*.hf.co https://*.ingest.sentry.io https://*.ingest.de.sentry.io https://*.clarity.ms https://vercel.live wss://ws-us3.pusher.com",
  `img-src 'self' data: blob: ${imageHosts} https://*.clarity.ms https://vercel.live https://vercel.com`,
  "style-src 'self' 'unsafe-inline' https://vercel.live",
  "font-src 'self' data: https://vercel.live https://assets.vercel.com",
  "frame-src https://vercel.live",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  ...(process.env.VERCEL_ENV === "preview"
    ? [{ key: "Content-Security-Policy-Report-Only", value: previewCspReportOnly }]
    : []),
];

const nextConfig: NextConfig = {
  // One Vercel variable (SENTRY_DSN, Preview-only for now) feeds both runtimes:
  // the server reads it directly, the browser gets it inlined here. A DSN is a
  // public, ingest-only key by design. Unset → monitoring stays fully off.
  env: {
    NEXT_PUBLIC_SENTRY_DSN: process.env.SENTRY_DSN ?? "",
    NEXT_PUBLIC_SENTRY_ENVIRONMENT: process.env.VERCEL_ENV ?? "development",
  },
  images: {
    // Only sources we actually normalize thumbnails from — narrow on purpose, see AGENTS.md.
    remotePatterns: [...REMOTE_IMAGE_PATTERNS],
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

// Error monitoring only: tracing/replay/debug code is tree-shaken out, no
// source-map upload (no auth token needed), no Sentry build telemetry, and
// no managed `/sentry-tunnel` route (the browser reports to Sentry directly,
// so that public proxy endpoint would only be unused attack surface).
export default withSentryConfig(nextConfig, {
  silent: true,
  telemetry: false,
  tunnelRoute: false,
  sourcemaps: { disable: true },
  bundleSizeOptimizations: {
    excludeDebugStatements: true,
    excludeTracing: true,
    excludeReplayIframe: true,
    excludeReplayShadowDom: true,
    excludeReplayWorker: true,
  },
});
