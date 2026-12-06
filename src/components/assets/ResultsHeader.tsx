import Link from "next/link";
import { Info } from "lucide-react";
import type { SortOption } from "@/domain/asset";
import type { SemanticStatus } from "@/hooks/useSemanticRanking";
import { SEMANTIC_STATUS_MESSAGES } from "@/components/search/SemanticStatusNote";
import { AUTHORIZED_INDEXED_CATALOG_SOURCES, LIVE_API_SOURCES } from "@/lib/sources/integrated-sources";
import { SortSelect } from "./SortSelect";

const LIVE_SOURCE_COUNT = LIVE_API_SOURCES.length + AUTHORIZED_INDEXED_CATALOG_SOURCES.length;

interface ResultsHeaderProps {
  readonly count: number;
  readonly sort: SortOption;
  readonly onSortChange: (sort: SortOption) => void;
  /**
   * True while the AI ranking mode is active (see useSemanticRanking):
   * `count` is then the FULL catalog re-sorted by relevance, not a filtered
   * match count (a natural-language sentence would otherwise zero out under
   * the strict keyword AND-filter) — the label must say so instead of
   * implying every item is a genuine match.
   */
  readonly aiRanked?: boolean;
  readonly semanticStatus: SemanticStatus;
}

export function ResultsHeader({ count, sort, onSortChange, aiRanked = false, semanticStatus }: ResultsHeaderProps) {
  return (
    <div className="relative flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="flex items-center gap-2 text-sm text-text-muted">
        {aiRanked ? (
          <p>
            <span className="font-semibold text-foreground">{count}</span> catalog items, ranked by AI relevance
          </p>
        ) : (
          <p>
            <span className="font-semibold text-foreground">{count}</span> live {count === 1 ? "result" : "results"}
          </p>
        )}
        <details>
          <summary
            aria-label="About these results"
            className="focus-ring flex size-6 cursor-pointer list-none items-center justify-center rounded-full text-text-faint hover:text-foreground [&::-webkit-details-marker]:hidden"
          >
            <Info size={16} aria-hidden="true" />
          </summary>
          <div className="absolute inset-x-0 top-full z-20 mt-2 rounded-xl border border-border-strong bg-surface p-3 text-xs leading-relaxed text-text-muted shadow-lg sm:right-auto sm:w-80">
            <p>{SEMANTIC_STATUS_MESSAGES[semanticStatus]}</p>
            <p className="mt-2">
              Only these {LIVE_SOURCE_COUNT} sources are searched inside AssetScout. The marketplaces further down the
              page are outbound links only — see{" "}
              <Link href="/sources" className="focus-ring rounded underline hover:text-foreground">
                Sources
              </Link>{" "}
              for what &quot;live&quot; means for each one.
            </p>
          </div>
        </details>
      </div>
      <SortSelect value={sort} onChange={onSortChange} />
    </div>
  );
}
