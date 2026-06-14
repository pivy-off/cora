"use client";

import { memo } from "react";

type ProductControlsProps = {
  voiceEnabled: boolean;
  soundsEnabled: boolean;
  onToggleVoice: () => void;
  onToggleSounds: () => void;
  onOpenDrafts: () => void;
  onTypeInstead: () => void;
  showTypeInstead: boolean;
  onOpenMemoryDebug?: () => void;
};

function ProductControlsInner({
  voiceEnabled,
  soundsEnabled,
  onToggleVoice,
  onToggleSounds,
  onOpenDrafts,
  onTypeInstead,
  showTypeInstead,
  onOpenMemoryDebug,
}: ProductControlsProps) {
  return (
    <div className="fixed bottom-6 left-6 z-20 flex items-center gap-1.5 pb-[env(safe-area-inset-bottom)] sm:left-8">
      <button
        type="button"
        onClick={onToggleVoice}
        className="glass-pill rounded-full px-3 py-1.5 text-[11px] font-medium text-[var(--cora-text-muted)] transition hover:text-[var(--cora-text)]"
        aria-pressed={voiceEnabled}
      >
        {voiceEnabled ? "Voice" : "Muted"}
      </button>
      <button
        type="button"
        onClick={onOpenDrafts}
        className="glass-pill rounded-full px-3 py-1.5 text-[11px] font-medium text-[var(--cora-text-muted)] transition hover:text-[var(--cora-text)]"
      >
        Saved
      </button>
      {showTypeInstead && (
        <button
          type="button"
          onClick={onTypeInstead}
          className="rounded-full px-2 py-1.5 text-[11px] text-[var(--cora-text-muted)] transition hover:text-[var(--cora-text)]"
        >
          Type
        </button>
      )}
      {onOpenMemoryDebug && (
        <button
          type="button"
          onClick={onOpenMemoryDebug}
          className="rounded-full px-2 py-1.5 text-[11px] text-[var(--cora-text-muted)]/70 transition hover:text-[var(--cora-text-muted)]"
        >
          Mem
        </button>
      )}
      <button
        type="button"
        onClick={onToggleSounds}
        className="rounded-full px-2 py-1.5 text-[11px] text-[var(--cora-text-muted)]/70 transition hover:text-[var(--cora-text-muted)]"
        aria-pressed={soundsEnabled}
      >
        {soundsEnabled ? "♪" : "○"}
      </button>
    </div>
  );
}

export const ProductControls = memo(ProductControlsInner);
