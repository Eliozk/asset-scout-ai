"use client";

interface SearchBarProps {
  readonly value: string;
  readonly onChange: (value: string) => void;
  /** Fires on explicit submission only (Enter or the button) — never on every keystroke. */
  readonly onSubmit?: () => void;
  /** True while a submitted search is genuinely in flight; repeat submissions are ignored meanwhile. */
  readonly busy?: boolean;
}

export function SearchBar({ value, onChange, onSubmit, busy = false }: SearchBarProps) {
  return (
    <form
      role="search"
      aria-label="AI-powered asset search"
      className="mx-auto mt-5 flex w-full max-w-2xl flex-col gap-3 sm:flex-row"
      onSubmit={(event) => {
        event.preventDefault();
        if (!busy) onSubmit?.();
      }}
    >
      <label htmlFor="asset-search-input" className="sr-only">
        Describe the asset you need
      </label>
      <div className="relative flex-1">
        <input
          id="asset-search-input"
          type="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Describe the asset you need"
          className="focus-ring w-full rounded-xl border border-border-strong bg-surface-elevated px-4 py-3.5 text-sm text-foreground placeholder:text-text-faint sm:text-base"
        />
      </div>
      <button
        type="submit"
        title="AI-powered asset search"
        aria-disabled={busy}
        aria-busy={busy}
        className="focus-ring inline-flex min-w-[9.5rem] items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-blue-500 aria-busy:cursor-progress aria-busy:bg-blue-700 sm:text-base"
      >
        {busy ? (
          <>
            <span
              aria-hidden="true"
              className="search-spinner h-[18px] w-[18px] rounded-full border-2 border-white/35 border-t-white"
            />
            Searching…
          </>
        ) : (
          "AI Search"
        )}
      </button>
    </form>
  );
}
