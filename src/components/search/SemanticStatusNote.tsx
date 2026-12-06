import type { SemanticStatus } from "@/hooks/useSemanticRanking";

/** Shown inside the results-count info control (ResultsHeader), not as a standing page note. */
export const SEMANTIC_STATUS_MESSAGES: Readonly<Record<SemanticStatus, string>> = {
  loading: "Loading AI search…",
  ready:
    "Search results are ranked by a small AI model that compares meaning, not just keywords — it runs entirely on your device, not the internet.",
  unavailable: "AI search isn't available on this device or browser right now — showing keyword-ranked results instead.",
};
