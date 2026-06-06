"use client";

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="cora-gradient-bg flex min-h-[100dvh] flex-col items-center justify-center px-6">
      <div className="glass-panel max-w-sm rounded-[28px] p-8 text-center">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--cora-blue)]">
          Cora
        </p>
        <h1 className="mt-2 text-lg font-semibold text-[var(--cora-text)]">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-[var(--cora-text-muted)]">
          The app hit an unexpected error. You can try again.
        </p>
        <button
          type="button"
          onClick={reset}
          className="glass-button-primary mt-6 w-full rounded-2xl py-3 text-sm font-semibold"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
