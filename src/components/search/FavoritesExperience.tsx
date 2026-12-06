"use client";

import { useAssetSearch } from "@/hooks/useAssetSearch";
import { useFavorites, useFavoritesReady } from "@/hooks/useFavorites";
import { useMissingSketchfabFavorites } from "@/hooks/useMissingSketchfabFavorites";
import { useMissingPixabayFavorites } from "@/hooks/useMissingPixabayFavorites";
import { AssetGrid } from "@/components/assets/AssetGrid";
import { EmptyState } from "@/components/states/EmptyState";
import { ErrorState } from "@/components/states/ErrorState";
import { LoadingState } from "@/components/states/LoadingState";
import { PoweredBySources } from "@/components/layout/PoweredBySources";

export function FavoritesExperience() {
  const { favoriteIds, favoriteSnapshots, toggleFavorite } = useFavorites();
  const favoritesReady = useFavoritesReady();
  // Empty query pulls the whole live Poly Haven/Kenney catalog (already
  // cached/bundled); we filter down to favorites client-side. Stale ids from
  // an older dataset simply won't match anything here — they don't break the
  // page. Sketchfab and Pixabay have no such bulk endpoint, so a favorited
  // asset from either is resolved separately, by id.
  const { results, status, error, isSearching } = useAssetSearch();
  const missingSketchfab = useMissingSketchfabFavorites(favoriteIds, results);
  const missingPixabay = useMissingPixabayFavorites(favoriteIds, results);
  const resolvedAssets = [
    ...results.filter((asset) => favoriteIds.includes(asset.id)),
    ...missingSketchfab.assets,
    ...missingPixabay.assets,
  ];
  // Sources without a by-id lookup (ambientCG, Wikimedia, NASA, Openverse) render from their saved snapshot.
  const favoriteAssets = [
    ...resolvedAssets,
    ...favoriteSnapshots.filter(
      (snapshot) => favoriteIds.includes(snapshot.id) && !resolvedAssets.some((asset) => asset.id === snapshot.id),
    ),
  ];
  // Results arrive progressively and the by-id lookups are separate requests:
  // until both are done, an empty list only means "not found yet".
  const resolving = isSearching || missingSketchfab.pending || missingPixabay.pending;

  // Storage not read yet (server / hydration render), or favorites still being found: skeleton, never "empty".
  if (!favoritesReady) return <LoadingState />;
  if (favoriteIds.length > 0 && favoriteAssets.length === 0 && resolving) return <LoadingState />;
  if (favoriteIds.length > 0 && status === "error") {
    return <ErrorState message={error ?? "Search is unavailable right now, so favorites can't be loaded."} />;
  }

  const unavailableIds = resolving ? [] : favoriteIds.filter((id) => !favoriteAssets.some((asset) => asset.id === id));

  return (
    <div>
      <p className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-text-muted">
        <span>
          {resolving && favoriteIds.length > 0 ? (
            "Loading your favorites…"
          ) : (
            <>
              <span className="font-semibold text-foreground">{favoriteAssets.length}</span> saved{" "}
              {favoriteAssets.length === 1 ? "asset" : "assets"}
            </>
          )}
        </span>
        <PoweredBySources />
      </p>

      {favoriteAssets.length > 0 ? (
        <AssetGrid assets={favoriteAssets} favoriteIds={favoriteIds} onToggleFavorite={toggleFavorite} />
      ) : favoriteIds.length === 0 ? (
        <EmptyState
          title="No favorites yet"
          description="Favorite assets from the Explore page to find them here."
        />
      ) : (
        <EmptyState
          title="Your saved assets couldn't be loaded"
          description="They are still saved. Their sources may be unavailable right now, or no longer list them."
        />
      )}

      {unavailableIds.length > 0 && (
        <section aria-label="Unavailable saved assets" className="mt-8 rounded-xl border border-border-subtle bg-surface p-4">
          <h2 className="text-sm font-semibold text-foreground">
            {unavailableIds.length} saved {unavailableIds.length === 1 ? "item" : "items"} can&apos;t be shown right now
          </h2>
          <p className="mt-1 text-xs text-text-muted">
            They are still saved. Their source may be unavailable, or they were saved before details were kept. Search
            for them again to restore the card, or remove them.
          </p>
          <ul className="mt-3 flex flex-col gap-2">
            {unavailableIds.map((id) => (
              <li key={id} className="flex items-center justify-between gap-3 text-xs text-text-muted">
                <span className="min-w-0 truncate font-mono">{id}</span>
                <button
                  type="button"
                  onClick={() => toggleFavorite(id)}
                  className="focus-ring shrink-0 rounded-md border border-border-strong px-2.5 py-1 font-medium text-foreground hover:bg-surface-hover"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
