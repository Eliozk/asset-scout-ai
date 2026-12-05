"use client";

import { useCallback, useRef, useState } from "react";
import type { SearchIntent } from "@/domain/search-intent";

export type QueryUnderstandingStatus =
  | "idle"
  | "understanding"
  | "understood"
  | "unavailable"
  | "cooldown";

interface QueryUnderstandingState {
  readonly status: QueryUnderstandingStatus;
  readonly intent: SearchIntent | null;
}

interface ApiResponseBody {
  readonly intent: SearchIntent | null;
  readonly reason?: string;
}

/** Upper bound on the wait for the route (its own provider budgets total ~9s), so a hung request can't stall a search. */
export const REQUEST_TIMEOUT_MS = 12_000;

/** Client-side submission cooldown — a lightweight, honest "don't hammer the button" guard, not a security control. */
const SUBMIT_COOLDOWN_MS = 1_500;

/**
 * Drives AI query understanding for exactly one explicitly-submitted search
 * at a time — it only ever fires on `submit()`, never on a keystroke.
 *
 * `submit()` resolves to the intent, to `null` when AI isn't available (search
 * with the original text), or to "skipped" when no search should run at all
 * (cooldown, or the request was superseded / reset).
 *
 * A new submit() call aborts any still-in-flight previous request (so a
 * user submitting twice quickly never races two stale responses against
 * each other), and a short client-side cooldown prevents rapid repeat
 * submissions from spamming the route.
 */
export function useQueryUnderstanding() {
  const [state, setState] = useState<QueryUnderstandingState>({ status: "idle", intent: null });
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastSubmitAtRef = useRef(0);

  const submit = useCallback(async (rawText: string): Promise<SearchIntent | null | "skipped"> => {
    const trimmed = rawText.trim();
    if (trimmed === "") {
      setState({ status: "idle", intent: null });
      return null;
    }

    const now = Date.now();
    if (now - lastSubmitAtRef.current < SUBMIT_COOLDOWN_MS) {
      setState((current) => ({ status: "cooldown", intent: current.intent }));
      return "skipped";
    }
    lastSubmitAtRef.current = now;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setState({ status: "understanding", intent: null });

    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, REQUEST_TIMEOUT_MS);
    const superseded = () => controller.signal.aborted && !timedOut;

    try {
      const response = await fetch("/api/query-understand", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed }),
        signal: controller.signal,
      });

      if (superseded()) return "skipped";

      if (!response.ok) {
        setState({ status: "unavailable", intent: null });
        return null;
      }

      const body = (await response.json()) as ApiResponseBody;
      if (superseded()) return "skipped";

      if (body.intent) {
        setState({ status: "understood", intent: body.intent });
        return body.intent;
      }

      setState({ status: "unavailable", intent: null });
      return null;
    } catch {
      if (superseded()) return "skipped";
      setState({ status: "unavailable", intent: null });
      return null;
    } finally {
      clearTimeout(timer);
    }
  }, []);

  /** The text was edited: abort any pending interpretation and clear its (now outdated) message. */
  const reset = useCallback(() => {
    abortControllerRef.current?.abort();
    setState((current) => (current.status === "idle" ? current : { status: "idle", intent: null }));
  }, []);

  return { status: state.status, intent: state.intent, submit, reset };
}
