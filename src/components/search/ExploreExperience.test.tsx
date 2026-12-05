import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/semantic/browser-runtime", () => ({ getSemanticRuntime: () => new Promise(() => {}) }));

import { ExploreExperience } from "./ExploreExperience";

const requested: string[] = [];
/** AI route answers with `aiStatus`; providers never answer, so a started search stays in flight. */
function stubNetwork(aiStatus: number) {
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      requested.push(String(url));
      if (String(url) === "/api/query-understand") return Promise.resolve(new Response("{}", { status: aiStatus }));
      return new Promise<Response>(() => {});
    }),
  );
}

const input = () => screen.getByLabelText("Describe the asset you need");
const type = (value: string) => fireEvent.change(input(), { target: { value } });
const submit = () => fireEvent.submit(screen.getByRole("search"));
const lights = () => document.querySelector(".source-lights");
const matching = (part: string) => requested.filter((url) => url.includes(part)).length;

describe("ExploreExperience explicit search", () => {
  beforeEach(() => {
    requested.length = 0;
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it("sends nothing while typing, and runs one search cycle on submit (AI 429 falls back to the typed text)", async () => {
    stubNetwork(429);
    render(<ExploreExperience />);
    await act(async () => {});
    const initial = requested.length;

    for (const value of ["s", "sw", "swor", "sword"]) type(value);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 400));
    });
    expect(requested.length).toBe(initial);
    expect(lights()).toBeNull();

    submit();
    submit(); // duplicate while busy
    await waitFor(() => expect(lights()).not.toBeNull());
    expect(matching("/api/query-understand")).toBe(1);
    await waitFor(() => expect(matching("/api/providers/sketchfab?q=sword")).toBe(1));

    type("swords"); // editing hides the outdated lights and AI message without searching
    expect(lights()).toBeNull();
    expect(screen.queryByText(/AI interpretation/)).toBeNull();
    expect(matching("q=swords")).toBe(0);
  }, 30_000);
});
