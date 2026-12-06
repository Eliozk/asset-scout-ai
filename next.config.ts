import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";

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

/**
 * Content-Security-Policy. Preview: ENFORCED. Production: REPORT-ONLY (staged) —
 * the Microsoft Clarity tag only runs on the Production hostname, so its
 * compatibility with this policy can only be observed there; flip Production to
 * enforcing once the live console shows no violations. Sources, by reason:
 * - 'wasm-unsafe-eval' + blob: + cdn.jsdelivr.net: the local semantic model
 *   (@huggingface/transformers -> onnxruntime-web WASM); weights come from Hugging Face.
 * - 'unsafe-inline' scripts/styles: Next.js inline bootstrap scripts. A nonce
 *   would force every page into dynamic rendering (no CDN cache), so this policy
 *   limits script origins and data destinations but does NOT stop inline XSS.
 * - clarity.ms / c.bing.com: Microsoft Clarity (production hostname, after consent).
 * - vercel.live: the Preview-only Vercel toolbar (not allowed on Production).
 */
function buildCsp(withToolbar: boolean): string {
  const live = withToolbar ? " https://vercel.live" : "";
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob: https://cdn.jsdelivr.net https://www.clarity.ms https://*.clarity.ms${live}`,
    "worker-src 'self' blob:",
    `connect-src 'self' https://cdn.jsdelivr.net https://huggingface.co https://*.huggingface.co https://*.hf.co https://*.ingest.sentry.io https://*.ingest.de.sentry.io https://*.clarity.ms https://c.bing.com${live}${withToolbar ? " wss://ws-us3.pusher.com" : ""}`,
    `img-src 'self' data: blob: ${imageHosts} https://*.clarity.ms https://c.bing.com${withToolbar ? " https://vercel.live https://vercel.com" : ""}`,
    `style-src 'self' 'unsafe-inline'${live}`,
    `font-src 'self' data:${withToolbar ? " https://vercel.live https://assets.vercel.com" : ""}`,
    withToolbar ? "frame-src https://vercel.live" : "frame-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join("; ");
}

const vercelEnv = process.env.VERCEL_ENV;

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  ...(vercelEnv === "preview" || vercelEnv === "production"
    ? [
        vercelEnv === "preview"
          ? { key: "Content-Security-Policy", value: buildCsp(true) }
          : { key: "Content-Security-Policy-Report-Only", value: buildCsp(false) },
        // Cross-origin isolation for the semantic model's WASM (it declares SharedArrayBuffer).
        // "credentialless" keeps third-party thumbnails working without CORP headers;
        // browsers without it (Safari) simply stay non-isolated and behave as before.
        { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
        { key: "Cross-Origin-Embedder-Policy", value: "credentialless" },
      ]
    : []),
];

const nextConfig: NextConfig = {
  // One Vercel variable (SENTRY_DSN) feeds both runtimes:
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
