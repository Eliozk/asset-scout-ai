"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { AssetSearchResult } from "@/domain/asset";
import { parseSnapshots, snapshotSourceOf, withSnapshot } from "@/lib/favorites/snapshots";
import { writeJson } from "@/lib/storage";

const FAVORITES_STORAGE_KEY = "asset-scout-ai:favorites";
const SNAPSHOTS_STORAGE_KEY = "asset-scout-ai:favorite-snapshots";
const EMPTY_FAVORITES: readonly string[] = [];
const EMPTY_SNAPSHOTS: readonly AssetSearchResult[] = [];

type Listener = () => void;
const listeners = new Set<Listener>();

// useSyncExternalStore requires getSnapshot to return a referentially stable
// value when nothing changed — otherwise React sees a "new" value on every
// check and re-renders forever. We cache the parsed array against the raw
// string last read, so JSON.parse only runs (and only produces a new
// reference) when the stored value actually changes.
let cachedRaw: string | null = null;
let cachedSnapshot: readonly string[] = EMPTY_FAVORITES;

function getSnapshot(): readonly string[] {
  if (typeof window === "undefined") return EMPTY_FAVORITES;

  const raw = window.localStorage.getItem(FAVORITES_STORAGE_KEY);
  if (raw === cachedRaw) return cachedSnapshot;

  cachedRaw = raw;
  try {
    cachedSnapshot = raw === null ? EMPTY_FAVORITES : (JSON.parse(raw) as readonly string[]);
  } catch {
    cachedSnapshot = EMPTY_FAVORITES;
  }
  return cachedSnapshot;
}

// Same referential-stability trick for the snapshot list (see above).
let cachedSnapshotsRaw: string | null = null;
let cachedSnapshots: readonly AssetSearchResult[] = EMPTY_SNAPSHOTS;

function getSnapshotsSnapshot(): readonly AssetSearchResult[] {
  if (typeof window === "undefined") return EMPTY_SNAPSHOTS;
  const raw = window.localStorage.getItem(SNAPSHOTS_STORAGE_KEY);
  if (raw === cachedSnapshotsRaw) return cachedSnapshots;
  cachedSnapshotsRaw = raw;
  try {
    cachedSnapshots = raw === null ? EMPTY_SNAPSHOTS : parseSnapshots(JSON.parse(raw));
  } catch {
    cachedSnapshots = EMPTY_SNAPSHOTS;
  }
  return cachedSnapshots;
}

const subscribeNever = () => () => {};

/**
 * False on the server and during the hydration render, true afterwards — so
 * "no favorites" can be told apart from "favorites not read from storage yet".
 */
export function useFavoritesReady(): boolean {
  return useSyncExternalStore(subscribeNever, () => true, () => false);
}

/** Server render (and pre-hydration client render) always has no favorites. */
function getServerSnapshot(): readonly string[] {
  return EMPTY_FAVORITES;
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function persist(next: readonly string[]): void {
  writeJson(FAVORITES_STORAGE_KEY, next);
  listeners.forEach((listener) => listener());
}

function persistSnapshots(next: readonly AssetSearchResult[]): void {
  writeJson(SNAPSHOTS_STORAGE_KEY, next);
  listeners.forEach((listener) => listener());
}

/**
 * Re-saves card snapshots for already-favorited assets from sources that cannot
 * be looked up by id (see lib/favorites/snapshots.ts). Lets favorites saved
 * before snapshots existed be rebuilt the next time those assets appear in results.
 */
export function backfillFavoriteSnapshots(assets: readonly AssetSearchResult[]): void {
  const ids = getSnapshot();
  const stored = getSnapshotsSnapshot();
  let next = stored;
  for (const asset of assets) {
    if (ids.includes(asset.id) && snapshotSourceOf(asset.id) !== null && !next.some((entry) => entry.id === asset.id)) {
      next = withSnapshot(next, asset);
    }
  }
  if (next !== stored) persistSnapshots(next);
}

/**
 * Favorite asset ids backed by localStorage. Built on useSyncExternalStore
 * (not useEffect + setState) so the server snapshot and first client render
 * agree — no manual hydration bookkeeping, no hydration mismatch.
 */
export function useFavorites() {
  const favoriteIds = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);

  const favoriteSnapshots = useSyncExternalStore(subscribe, getSnapshotsSnapshot, () => EMPTY_SNAPSHOTS);

  /** `asset` lets sources without a by-id lookup keep a card snapshot alongside the id. */
  const toggleFavorite = useCallback((assetId: string, asset?: AssetSearchResult) => {
    const current = getSnapshot();
    if (current.includes(assetId)) {
      persist(current.filter((id) => id !== assetId));
      const stored = getSnapshotsSnapshot();
      if (stored.some((entry) => entry.id === assetId)) {
        persistSnapshots(stored.filter((entry) => entry.id !== assetId));
      }
      return;
    }
    persist([...current, assetId]);
    if (asset && asset.id === assetId && snapshotSourceOf(assetId) !== null) {
      persistSnapshots(withSnapshot(getSnapshotsSnapshot(), asset));
    }
  }, []);

  const isFavorite = useCallback((assetId: string) => favoriteIds.includes(assetId), [favoriteIds]);

  return { favoriteIds, favoriteSnapshots, isFavorite, toggleFavorite };
}
