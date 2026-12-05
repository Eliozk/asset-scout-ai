"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { AssetSearchProvider, AssetSearchQuery, AssetSearchResult } from "@/domain/asset";
import { DEFAULT_QUERY } from "@/domain/asset";
import { polyHavenSearchProvider } from "@/lib/providers/polyhaven/provider";
import { sketchfabSearchProvider } from "@/lib/providers/sketchfab/provider";
import { kenneyCatalogSearchProvider } from "@/lib/providers/kenney/provider";
import { pixabaySearchProvider } from "@/lib/providers/pixabay/provider";
import { ambientCGSearchProvider } from "@/lib/providers/ambientcg/provider";
import { wikimediaSearchProvider } from "@/lib/providers/wikimedia/provider";
import { nasaSearchProvider } from "@/lib/providers/nasa/provider";
import { openverseSearchProvider } from "@/lib/providers/openverse/provider";
import { fetchCombinedResultsProgressively } from "@/lib/search/combined-search";
import type { ProviderOutcome } from "@/lib/search/aggregate-providers";
import { reportSearchOutage } from "@/lib/monitoring/report-search-outage";

const DEFAULT_PROVIDERS: readonly AssetSearchProvider[] = [
  polyHavenSearchProvider,
  sketchfabSearchProvider,
  kenneyCatalogSearchProvider,
  pixabaySearchProvider,
  ambientCGSearchProvider,
  wikimediaSearchProvider,
  nasaSearchProvider,
  openverseSearchProvider,
];

/** Pause after the last keystroke before the providers are queried, so typing doesn't fan out per letter. */
export const TYPING_DEBOUNCE_MS = 250;

/** Real, per-provider status of the CURRENT search — presentation data only (see SearchSourceLights). */
export interface SourceProgress {
  readonly id: string;
  readonly label: string;
  readonly status: ProviderOutcome["status"];
}

interface ProgressState {
  readonly query: AssetSearchQuery;
  readonly outcomes: readonly ProviderOutcome[];
}

interface SettledResult {
  readonly query: AssetSearchQuery;
  /** True once every provider has settled or timed out (the last snapshot). */
  readonly final: boolean;
  readonly status: "success" | "error";
  readonly results: readonly AssetSearchResult[];
  readonly error: string | null;
  readonly providerOutcomes: readonly ProviderOutcome[];
}

/**
 * Drives asset search across one or more AssetSearchProvider sources,
 * queried in parallel with individual timeouts (see lib/search/aggregate-providers.ts)
 * so one source failing (e.g. Sketchfab down) never breaks another (e.g.
 * Poly Haven). Defaults to the live Poly Haven + Sketchfab providers; pass
 * an explicit provider list for tests/development.
 *
 * `status: "error"` only fires when EVERY provider failed — a partial
 * failure stays "success" with a smaller result set, surfaced instead via
 * `providerOutcomes` for a non-blocking "source unavailable" notice.
 *
 * Results arrive progressively (see searchProvidersProgressively): a single
 * hanging source can't hold the page for its full timeout — healthy results
 * show within a few seconds, and late arrivals are merged in when they land.
 *
 * Status is derived during render by comparing the last *settled* query to
 * the current one, rather than set with a synchronous setState call inside
 * the effect body — that pattern causes an avoidable extra render and is
 * flagged by react-hooks/set-state-in-effect.
 */
export function useAssetSearch(providers: readonly AssetSearchProvider[] = DEFAULT_PROVIDERS) {
  const [query, setQuery] = useState<AssetSearchQuery>(DEFAULT_QUERY);
  const [settled, setSettled] = useState<SettledResult | null>(null);
  const [progress, setProgress] = useState<ProgressState | null>(null);

  const fetchedTextRef = useRef(DEFAULT_QUERY.text);

  useEffect(() => {
    let cancel: (() => void) | undefined;
    const start = () => {
      fetchedTextRef.current = query.text;
      cancel = fetchCombinedResultsProgressively(
      providers,
      query,
      ({ results, providerOutcomes }, isFinal) => {
        const allFailed =
          isFinal && providerOutcomes.length > 0 && providerOutcomes.every((o) => o.status === "rejected");
        if (allFailed) {
          const message = providerOutcomes[0]?.error ?? "Search failed unexpectedly.";
          reportSearchOutage(providerOutcomes.map((o) => o.providerId));
          setSettled({ query, final: true, status: "error", results: [], error: message, providerOutcomes });
        } else {
          setSettled({ query, final: isFinal, status: "success", results, error: null, providerOutcomes });
        }
      },
      { onProgress: (outcomes) => setProgress({ query, outcomes }) },
      );
    };
    // Only text edits wait; first load, filters and sort start immediately.
    const delay = query.text === fetchedTextRef.current || query.text === "" ? 0 : TYPING_DEBOUNCE_MS;
    const timer = delay ? setTimeout(start, delay) : undefined;
    if (!delay) start();
    return () => {
      clearTimeout(timer);
      cancel?.();
    };
  }, [providers, query]);

  const isCurrent = settled !== null && settled.query === query;
  const isSearching = !(isCurrent && settled.final);
  const currentOutcomes = progress !== null && progress.query === query ? progress.outcomes : null;

  const sources = useMemo<readonly SourceProgress[]>(
    () =>
      providers.map((provider, index) => ({
        id: provider.id,
        label: provider.label,
        // Until a provider reports in for THIS query it is genuinely still pending.
        status: currentOutcomes?.[index]?.status ?? "pending",
      })),
    [providers, currentOutcomes],
  );

  return useMemo(
    () => ({
      query,
      setQuery,
      status: isCurrent ? settled.status : ("loading" as const),
      results: isCurrent ? settled.results : [],
      error: isCurrent ? settled.error : null,
      providerOutcomes: isCurrent ? settled.providerOutcomes : [],
      isSearching,
      sources,
    }),
    [query, isCurrent, settled, isSearching, sources],
  );
}
