import {
  ASSET_DIMENSIONS,
  ASSET_FILE_FORMATS,
  ASSET_LICENSES,
  ASSET_STYLES,
  ASSET_TYPES,
  ENGINE_COMPATIBILITIES,
  type AssetSearchResult,
  type AssetSourceId,
} from "@/domain/asset";

/**
 * Favorites are stored as ids. Sketchfab and Pixabay are resolved again by id,
 * and Poly Haven / Kenney come from a bulk catalog. The four sources below have
 * neither (their providers return nothing for a blank query), so a favorite from
 * them keeps a small, validated snapshot — just enough to render its card again.
 * Pixabay is deliberately NOT here: its terms forbid storing its image URLs.
 */
export const SNAPSHOT_SOURCES = ["ambientcg", "wikimedia", "nasa", "openverse"] as const satisfies readonly AssetSourceId[];
type SnapshotSource = (typeof SNAPSHOT_SOURCES)[number];

export const MAX_SNAPSHOTS = 100;

interface SourceRules {
  /** The only host a stored thumbnail may point at. */
  readonly thumbnailHost: string;
  /** Hosts a stored source link may point at; null = any https host (Openverse links to the original site). */
  readonly linkHosts: readonly string[] | null;
}

const RULES: Readonly<Record<SnapshotSource, SourceRules>> = {
  ambientcg: { thumbnailHost: "acg-media.struffelproductions.com", linkHosts: ["ambientcg.com", "www.ambientcg.com"] },
  wikimedia: { thumbnailHost: "upload.wikimedia.org", linkHosts: ["commons.wikimedia.org"] },
  nasa: { thumbnailHost: "images-assets.nasa.gov", linkHosts: ["images.nasa.gov"] },
  openverse: { thumbnailHost: "api.openverse.org", linkHosts: null },
};

export function snapshotSourceOf(assetId: string): SnapshotSource | null {
  const prefix = assetId.split(":", 1)[0];
  return (SNAPSHOT_SOURCES as readonly string[]).includes(prefix) ? (prefix as SnapshotSource) : null;
}

function httpsUrl(value: unknown, allowedHosts: readonly string[] | null): string | null {
  if (typeof value !== "string" || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username !== "" || url.password !== "") return null;
    if (allowedHosts !== null && !allowedHosts.includes(url.hostname)) return null;
    return url.toString();
  } catch {
    return null;
  }
}

const text = (value: unknown, max: number): string | null =>
  typeof value === "string" && value.trim() !== "" ? value.slice(0, max) : null;

function oneOf<T extends string>(allowed: readonly T[], value: unknown): T | null {
  return typeof value === "string" && (allowed as readonly string[]).includes(value) ? (value as T) : null;
}

function listOf<T extends string>(allowed: readonly T[], value: unknown, max: number): T[] {
  if (!Array.isArray(value)) return [];
  return value.map((entry) => oneOf(allowed, entry)).filter((entry): entry is T => entry !== null).slice(0, max);
}

/** Validates untrusted (localStorage) data into a renderable asset, or null. Never throws. */
export function parseSnapshot(raw: unknown): AssetSearchResult | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const id = text(r.id, 200);
  if (id === null) return null;
  const source = snapshotSourceOf(id);
  if (source === null || r.source !== source) return null;
  const rules = RULES[source];

  const name = text(r.name, 300);
  const externalUrl = httpsUrl(r.externalUrl, rules.linkHosts);
  const category = oneOf(ASSET_DIMENSIONS, r.category);
  const assetType = oneOf(ASSET_TYPES, r.assetType);
  const license = oneOf(ASSET_LICENSES, r.license);
  const style = oneOf(ASSET_STYLES, r.style);
  if (!name || !externalUrl || !category || !assetType || !license || !style) return null;

  const pricing = { model: "free" } as const;
  const thumbnailUrl = httpsUrl(r.thumbnailUrl, [rules.thumbnailHost]);
  const formats = listOf(ASSET_FILE_FORMATS, r.formats, 12);
  const authors = Array.isArray(r.authors)
    ? r.authors.map((a) => text(a, 120)).filter((a): a is string => a !== null).slice(0, 5)
    : [];
  const licenseDetail = text(r.licenseDetail, 200);
  const resolution = text(r.resolution, 40);
  const matchScore = typeof r.matchScore === "number" && Number.isFinite(r.matchScore) ? Math.min(100, Math.max(0, r.matchScore)) : 0;

  return {
    id,
    name,
    description: text(r.description, 400) ?? "",
    source,
    category,
    assetType,
    pricing,
    license,
    ...(licenseDetail ? { licenseDetail } : {}),
    ...(formats.length > 0 ? { formats } : {}),
    engines: listOf(ENGINE_COMPATIBILITIES, r.engines, 4),
    style,
    tags: Array.isArray(r.tags) ? r.tags.map((t) => text(t, 40)).filter((t): t is string => t !== null).slice(0, 10) : [],
    matchScore,
    whyItFits: text(r.whyItFits, 300) ?? "",
    externalUrl,
    addedAt: text(r.addedAt, 40) ?? "",
    ...(thumbnailUrl ? { thumbnailUrl } : {}),
    ...(authors.length > 0 ? { authors } : {}),
    ...(resolution ? { resolution } : {}),
  };
}

/** Keeps only valid snapshots, one per id (last wins), at most MAX_SNAPSHOTS (oldest dropped). */
export function parseSnapshots(raw: unknown): AssetSearchResult[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, AssetSearchResult>();
  for (const entry of raw) {
    const snapshot = parseSnapshot(entry);
    if (snapshot) {
      byId.delete(snapshot.id);
      byId.set(snapshot.id, snapshot);
    }
  }
  return [...byId.values()].slice(-MAX_SNAPSHOTS);
}

/** Returns the snapshot list with `asset` added (or refreshed). Unsupported or invalid assets leave it unchanged. */
export function withSnapshot(current: readonly AssetSearchResult[], asset: AssetSearchResult): readonly AssetSearchResult[] {
  const snapshot = parseSnapshot(asset);
  if (snapshot === null) return current;
  return parseSnapshots([...current.filter((entry) => entry.id !== snapshot.id), snapshot]);
}
