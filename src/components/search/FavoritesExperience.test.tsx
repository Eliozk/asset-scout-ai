import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const search = vi.hoisted(() => ({
  value: { results: [] as { id: string }[], status: "success", error: null, isSearching: false },
}));
const missing = vi.hoisted(() => ({ value: { assets: [] as { id: string }[], pending: false } }));

vi.mock("@/hooks/useAssetSearch", () => ({ useAssetSearch: () => search.value }));
vi.mock("@/hooks/useMissingSketchfabFavorites", () => ({ useMissingSketchfabFavorites: () => missing.value }));
vi.mock("@/hooks/useMissingPixabayFavorites", () => ({
  useMissingPixabayFavorites: () => ({ assets: [], pending: false }),
}));
vi.mock("@/components/layout/PoweredBySources", () => ({ PoweredBySources: () => null }));
vi.mock("@/components/assets/AssetGrid", () => ({
  AssetGrid: ({ assets }: { assets: { id: string }[] }) => <ul>{assets.map((a) => <li key={a.id}>{a.id}</li>)}</ul>,
}));

import { FavoritesExperience } from "./FavoritesExperience";

const save = (ids: string[]) => window.localStorage.setItem("asset-scout-ai:favorites", JSON.stringify(ids));

describe("FavoritesExperience empty state", () => {
  beforeEach(() => {
    search.value = { results: [], status: "success", error: null, isSearching: false };
    missing.value = { assets: [], pending: false };
  });
  afterEach(() => {
    cleanup();
    window.localStorage.clear();
  });

  it("is empty immediately when nothing is saved, without waiting for the catalog", () => {
    search.value = { ...search.value, isSearching: true };
    render(<FavoritesExperience />);
    expect(screen.getByText("No favorites yet")).toBeTruthy();
  });

  it("never claims 'no favorites' while saved ones are still being found (partial catalog)", () => {
    save(["nasa:1"]);
    search.value = { ...search.value, isSearching: true };
    render(<FavoritesExperience />);
    expect(screen.queryByText("No favorites yet")).toBeNull();
    expect(screen.getByRole("status", { name: "Loading results" })).toBeTruthy();
  });

  it("never claims 'no favorites' while a by-id lookup is in flight", () => {
    save(["sketchfab:abc"]);
    missing.value = { assets: [], pending: true };
    render(<FavoritesExperience />);
    expect(screen.queryByText("No favorites yet")).toBeNull();
  });

  it("shows saved favorites with their count once found", () => {
    save(["polyhaven:a"]);
    search.value = { ...search.value, results: [{ id: "polyhaven:a" }] };
    render(<FavoritesExperience />);
    expect(screen.getByText("polyhaven:a")).toBeTruthy();
    expect(screen.getByText("saved", { exact: false }).textContent).toContain("1");
  });

  it("says saved assets could not be loaded (not 'no favorites') when none resolve", () => {
    save(["polyhaven:gone"]);
    render(<FavoritesExperience />);
    expect(screen.queryByText("No favorites yet")).toBeNull();
    expect(screen.getByText("Your saved assets couldn't be loaded")).toBeTruthy();
  });

  it("renders a saved card from its snapshot immediately (source without by-id lookup)", () => {
    save(["nasa:1"]);
    window.localStorage.setItem(
      "asset-scout-ai:favorite-snapshots",
      JSON.stringify([{
        id: "nasa:1", name: "Moon", description: "", source: "nasa", category: "2D", assetType: "Texture",
        pricing: { model: "free" }, license: "CC0", engines: [], style: "Realistic", tags: [], matchScore: 10,
        whyItFits: "", externalUrl: "https://images.nasa.gov/details/1", addedAt: "",
      }]),
    );
    render(<FavoritesExperience />);
    expect(screen.getByText("nasa:1")).toBeTruthy();
    expect(screen.queryByText("No favorites yet")).toBeNull();
  });

  it("keeps a legacy favorite that cannot be rebuilt visible, with a way to remove it", () => {
    save(["openverse:old"]);
    render(<FavoritesExperience />);
    expect(screen.getByText("openverse:old")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Remove" })).toBeTruthy();
    expect(JSON.parse(window.localStorage.getItem("asset-scout-ai:favorites") ?? "[]")).toEqual(["openverse:old"]);
  });
});
