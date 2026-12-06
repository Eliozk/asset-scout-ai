import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useFavorites } from "./useFavorites";

afterEach(() => {
  window.localStorage.clear();
});

describe("useFavorites", () => {
  it("starts with no favorites when storage is empty", () => {
    const { result } = renderHook(() => useFavorites());
    expect(result.current.favoriteIds).toEqual([]);
    expect(result.current.isFavorite("dragon")).toBe(false);
  });

  it("adds and removes a favorite, persisting to localStorage", () => {
    const { result } = renderHook(() => useFavorites());

    act(() => {
      result.current.toggleFavorite("dragon");
    });
    expect(result.current.favoriteIds).toEqual(["dragon"]);
    expect(JSON.parse(window.localStorage.getItem("asset-scout-ai:favorites") ?? "[]")).toEqual(["dragon"]);

    act(() => {
      result.current.toggleFavorite("dragon");
    });
    expect(result.current.favoriteIds).toEqual([]);
  });

  it("reads previously persisted favorites on mount", () => {
    window.localStorage.setItem("asset-scout-ai:favorites", JSON.stringify(["sword"]));

    const { result } = renderHook(() => useFavorites());

    expect(result.current.favoriteIds).toEqual(["sword"]);
    expect(result.current.isFavorite("sword")).toBe(true);
  });

  it("keeps a card snapshot for a source without by-id lookup and removes it with the favorite", () => {
    const asset = {
      id: "nasa:1", name: "Moon", description: "", source: "nasa", category: "2D", assetType: "Texture",
      pricing: { model: "free" }, license: "CC0", engines: [], style: "Realistic", tags: [], matchScore: 10,
      whyItFits: "", externalUrl: "https://images.nasa.gov/details/1", addedAt: "",
    } as const;
    const { result } = renderHook(() => useFavorites());

    act(() => result.current.toggleFavorite("nasa:1", asset));
    expect(result.current.favoriteIds).toEqual(["nasa:1"]);
    expect(result.current.favoriteSnapshots.map((entry) => entry.id)).toEqual(["nasa:1"]);

    act(() => result.current.toggleFavorite("nasa:1", asset));
    expect(result.current.favoriteIds).toEqual([]);
    expect(result.current.favoriteSnapshots).toEqual([]);
  });

  it("stores no snapshot for sources that are resolved by id", () => {
    const { result } = renderHook(() => useFavorites());
    act(() => result.current.toggleFavorite("sketchfab:abc", { id: "sketchfab:abc" } as never));
    expect(window.localStorage.getItem("asset-scout-ai:favorite-snapshots")).toBeNull();
  });
});
