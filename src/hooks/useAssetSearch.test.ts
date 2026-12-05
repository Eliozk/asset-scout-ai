import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AssetSearchProvider } from "@/domain/asset";
import { TYPING_DEBOUNCE_MS, useAssetSearch } from "./useAssetSearch";

describe("useAssetSearch", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("queries providers once for a burst of typing, and immediately for the first load", async () => {
    vi.useFakeTimers();
    const search = vi.fn().mockResolvedValue([]);
    const providers: AssetSearchProvider[] = [{ id: "fake", label: "Fake", search }];
    const { result } = renderHook(() => useAssetSearch(providers));
    expect(search).toHaveBeenCalledTimes(1);

    for (const text of ["s", "sw", "swo", "sword"]) {
      act(() => result.current.setQuery((current) => ({ ...current, text })));
    }
    expect(search).toHaveBeenCalledTimes(1);
    expect(result.current.isSearching).toBe(true);

    await act(() => vi.advanceTimersByTimeAsync(TYPING_DEBOUNCE_MS));
    expect(search).toHaveBeenCalledTimes(2);
    expect(search).toHaveBeenLastCalledWith(expect.objectContaining({ text: "sword" }));
    expect(result.current.isSearching).toBe(false);
  });
});
