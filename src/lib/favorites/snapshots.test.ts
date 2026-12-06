import { describe, expect, it } from "vitest";
import type { AssetSearchResult } from "@/domain/asset";
import { MAX_SNAPSHOTS, parseSnapshot, parseSnapshots, snapshotSourceOf, withSnapshot } from "./snapshots";

const nasa: AssetSearchResult = {
  id: "nasa:PIA12345",
  name: "Saturn rings",
  description: "A photo",
  source: "nasa",
  category: "2D",
  assetType: "Texture",
  pricing: { model: "free" },
  license: "CC0",
  licenseDetail: "Public domain (NASA)",
  engines: ["Engine-agnostic"],
  style: "Realistic",
  tags: ["saturn"],
  matchScore: 40,
  whyItFits: "Matches 'saturn'.",
  externalUrl: "https://images.nasa.gov/details/PIA12345",
  addedAt: "2026-01-01",
  thumbnailUrl: "https://images-assets.nasa.gov/image/PIA12345/PIA12345~thumb.jpg",
  authors: ["NASA"],
};

describe("favorite snapshots", () => {
  it("recognises the four sources without a by-id lookup, and no others", () => {
    expect(snapshotSourceOf("nasa:1")).toBe("nasa");
    expect(snapshotSourceOf("openverse:abc")).toBe("openverse");
    expect(snapshotSourceOf("pixabay:1")).toBeNull();
    expect(snapshotSourceOf("sketchfab:abc")).toBeNull();
    expect(snapshotSourceOf("legacy-id")).toBeNull();
  });

  it("round-trips a valid asset with its title, links, license and attribution", () => {
    expect(parseSnapshot(JSON.parse(JSON.stringify(nasa)))).toEqual(nasa);
  });

  it("rejects non-https links, wrong hosts and credentialed URLs", () => {
    expect(parseSnapshot({ ...nasa, externalUrl: "javascript:alert(1)" })).toBeNull();
    expect(parseSnapshot({ ...nasa, externalUrl: "http://images.nasa.gov/x" })).toBeNull();
    expect(parseSnapshot({ ...nasa, externalUrl: "https://evil.example/x" })).toBeNull();
    expect(parseSnapshot({ ...nasa, externalUrl: "https://user:pw@images.nasa.gov/x" })).toBeNull();
  });

  it("drops a thumbnail on a foreign host but keeps the card (placeholder shows instead)", () => {
    const parsed = parseSnapshot({ ...nasa, thumbnailUrl: "https://evil.example/t.jpg" });
    expect(parsed).not.toBeNull();
    expect(parsed?.thumbnailUrl).toBeUndefined();
  });

  it("lets Openverse link to any https original page", () => {
    const openverse = { ...nasa, id: "openverse:1", source: "openverse", externalUrl: "https://example.org/photo", thumbnailUrl: "https://api.openverse.org/v1/images/1/thumb/" };
    expect(parseSnapshot(openverse)?.externalUrl).toBe("https://example.org/photo");
  });

  it("rejects junk, unknown enums and mismatched source/id", () => {
    expect(parseSnapshot(null)).toBeNull();
    expect(parseSnapshot("x")).toBeNull();
    expect(parseSnapshot({ ...nasa, assetType: "Spaceship" })).toBeNull();
    expect(parseSnapshot({ ...nasa, source: "wikimedia" })).toBeNull();
    expect(parseSnapshot({ ...nasa, id: "pixabay:1", source: "pixabay" })).toBeNull();
  });

  it("deduplicates by id and caps growth, dropping the oldest", () => {
    const many = Array.from({ length: MAX_SNAPSHOTS + 5 }, (_, i) => ({ ...nasa, id: `nasa:${i}` }));
    const parsed = parseSnapshots([...many, { ...nasa, id: "nasa:0", name: "Newer" }]);
    expect(parsed).toHaveLength(MAX_SNAPSHOTS);
    expect(parsed.at(-1)?.name).toBe("Newer");
    expect(parsed.some((entry) => entry.id === "nasa:1")).toBe(false);
  });

  it("withSnapshot ignores unsupported sources", () => {
    expect(withSnapshot([], { ...nasa, id: "pixabay:1", source: "pixabay" } as AssetSearchResult)).toEqual([]);
    expect(withSnapshot([], nasa)).toHaveLength(1);
  });
});
