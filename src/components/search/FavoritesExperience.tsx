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
  const { favoriteIds, toggleFavorite } = useFavorites();
  const favoritesReady = useFavoritesReady();
  // Empty query pulls the whole live Poly Haven/Kenney catalog (already
  // cached/bundled); we filter down to favorites client-side. Stale ids from
  // an older dataset simply won't match anything here — they don't break the
  // page. Sketchfab and Pixabay have no such bulk endpoint, so a favorited
  // asset from either is resolved separately, by id.
  const { results, status, error, isSearching } = useAssetSearch();
  const missingSketchfab = useMissingSketchfabFavorites(favoriteIds, results);
  const missingPixabay = useMissingPixabayFavorites(favoriteIds, results);
  const favoriteAssets = [
    ...results.filter((asset) => favoriteIds.includes(asset.id)),
    ...missingSketchfab.assets,
    ...missingPixabay.assets,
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
    </div>
  );
}
