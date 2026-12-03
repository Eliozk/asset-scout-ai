import type { SourceProgress } from "@/hooks/useAssetSearch";

const DOT_CLASS: Record<SourceProgress["status"], string> = {
  pending: "source-light-pending bg-accent-cyan",
  fulfilled: "bg-accent-cyan",
  rejected: "bg-red-400",
};

const CHIP_CLASS: Record<SourceProgress["status"], string> = {
  pending: "border-border-subtle text-text-faint",
  fulfilled: "border-cyan-800 text-text-muted",
  rejected: "border-red-900 text-red-300",
};

/**
 * One chip per source, driven ONLY by that provider's real outcome for the
 * current search (see useAssetSearch `sources`): it blinks while the request
 * is genuinely in flight and settles to cyan (answered) or red (failed /
 * timed out). No timers, no simulated progress. Rendered only while a search
 * is running; the existing ProviderErrorBanner still explains failures after.
 */
export function SearchSourceLights({ sources }: { readonly sources: readonly SourceProgress[] }) {
  const responded = sources.filter((source) => source.status !== "pending").length;

  return (
    <div className="source-lights mx-auto mt-3 max-w-3xl">
      <ul className="flex flex-wrap justify-center gap-1.5" aria-hidden="true">
        {sources.map((source) => (
          <li
            key={source.id}
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] transition-colors ${CHIP_CLASS[source.status]}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASS[source.status]}`} />
            {source.label}
          </li>
        ))}
      </ul>
      <p role="status" aria-live="polite" className="mt-2 text-center text-xs text-text-faint">
        Searching sources… {responded} of {sources.length} responded
      </p>
    </div>
  );
}
