export function SearchHero() {
  return (
    <div className="mx-auto max-w-4xl text-center">
      <span className="inline-flex rounded-full border border-border-strong bg-surface px-3 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-accent-cyan">
        AI Asset Search
      </span>
      <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-[2.6rem]">
        Find the right asset{" "}
        <span className="block whitespace-nowrap text-accent-cyan sm:inline">for your game</span>
      </h1>
    </div>
  );
}
