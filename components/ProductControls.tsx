"use client";

type ProductControlsProps = {
  voiceEnabled: boolean;
  soundsEnabled: boolean;
  onToggleVoice: () => void;
  onToggleSounds: () => void;
  onOpenDrafts: () => void;
  onTypeInstead: () => void;
  showTypeInstead: boolean;
};

export function ProductControls({
  voiceEnabled,
  soundsEnabled,
  onToggleVoice,
  onToggleSounds,
  onOpenDrafts,
  onTypeInstead,
  showTypeInstead,
}: ProductControlsProps) {
  return (
    <div className="fixed bottom-6 left-6 z-20 flex flex-col gap-2 pb-[env(safe-area-inset-bottom)] sm:left-8">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onToggleVoice}
          className="glass-pill rounded-full px-3 py-1.5 text-[11px] font-medium text-[var(--cora-text-muted)] transition hover:text-[var(--cora-text)]"
        >
          {voiceEnabled ? "Voice on" : "Muted"}
        </button>
        <button
          type="button"
          onClick={onToggleSounds}
          className="glass-pill rounded-full px-3 py-1.5 text-[11px] font-medium text-[var(--cora-text-muted)]"
        >
          {soundsEnabled ? "Sounds on" : "Sounds off"}
        </button>
      </div>
      <button
        type="button"
        onClick={onOpenDrafts}
        className="glass-pill w-fit rounded-full px-3 py-1.5 text-[11px] font-medium text-[var(--cora-text)]"
      >
        Drafts
      </button>
      {showTypeInstead && (
        <button
          type="button"
          onClick={onTypeInstead}
          className="w-fit text-[11px] text-[var(--cora-text-muted)] underline-offset-2 hover:underline"
        >
          Type instead
        </button>
      )}
    </div>
  );
}
