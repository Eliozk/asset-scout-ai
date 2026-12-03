import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

/**
 * Deliberately NOT a Content-Security-Policy: the local semantic model
 * (@huggingface/transformers) downloads its ONNX weights + tokenizer from
 * Hugging Face's CDN (huggingface.co and its LFS storage hosts), which
 * rotates/uses multiple subdomains that aren't fully enumerable without
 * live testing every one. A `connect-src`/`script-src` CSP tight enough to
 * be meaningful risks silently breaking model loading (and/or the
 * next/image remote hosts, or one of the 10 external marketplace links) —
 * see Milestone 5's explicit instruction not to add one without testing
 * every required domain first. The headers below are all safe, standard,
 * and don't restrict any outbound host at all.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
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
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.polyhaven.com",
      },
      {
        protocol: "https",
        hostname: "media.sketchfab.com",
      },
      {
        protocol: "https",
        hostname: "kenney.nl",
      },
      {
        protocol: "https",
        hostname: "cdn.pixabay.com",
      },
      {
        protocol: "https",
        hostname: "pixabay.com",
        pathname: "/get/**",
      },
      {
        protocol: "https",
        hostname: "acg-media.struffelproductions.com",
      },
      {
        protocol: "https",
        hostname: "upload.wikimedia.org",
      },
      {
        protocol: "https",
        hostname: "images-assets.nasa.gov",
      },
      {
        protocol: "https",
        hostname: "api.openverse.org",
      },
    ],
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
