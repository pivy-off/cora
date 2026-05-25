"use client";

type AmbientControlsProps = {
  voiceEnabled: boolean;
  soundsEnabled: boolean;
  gmailConnected: boolean;
  gmailEmail?: string | null;
  onToggleVoice: () => void;
  onToggleSounds: () => void;
  onConnectGmail: () => void;
  onDisconnectGmail: () => void;
  onTypeInstead: () => void;
  showTypeInstead: boolean;
};

export function AmbientControls({
  voiceEnabled,
  soundsEnabled,
  gmailConnected,
  gmailEmail,
  onToggleVoice,
  onToggleSounds,
  onConnectGmail,
  onDisconnectGmail,
  onTypeInstead,
  showTypeInstead,
}: AmbientControlsProps) {
  return (
    <div className="fixed bottom-6 left-6 z-20 flex flex-col gap-2 sm:left-8">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onToggleVoice}
          className="rounded-full bg-white/75 px-3 py-1.5 text-xs font-medium text-[var(--cora-text-muted)] shadow-sm backdrop-blur-md transition hover:bg-white hover:text-[var(--cora-text)]"
          aria-pressed={voiceEnabled}
        >
          {voiceEnabled ? "Voice on" : "Voice muted"}
        </button>
        <button
          type="button"
          onClick={onToggleSounds}
          className="rounded-full bg-white/75 px-3 py-1.5 text-xs font-medium text-[var(--cora-text-muted)] shadow-sm backdrop-blur-md transition hover:bg-white"
          aria-pressed={soundsEnabled}
        >
          {soundsEnabled ? "Sounds on" : "Sounds off"}
        </button>
      </div>

      {gmailConnected ? (
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[var(--cora-green-soft)]/50 px-3 py-1 text-xs text-[var(--cora-text)]">
            Gmail · {gmailEmail?.split("@")[0] ?? "connected"}
          </span>
          <button
            type="button"
            onClick={onDisconnectGmail}
            className="text-xs text-[var(--cora-text-muted)] underline-offset-2 hover:underline"
          >
            Sign out
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onConnectGmail}
          className="w-fit rounded-full border border-[var(--cora-beige)] bg-white/80 px-3 py-1.5 text-xs font-medium text-[var(--cora-text)] shadow-sm backdrop-blur-md transition hover:bg-white"
        >
          Connect Gmail
        </button>
      )}

      {showTypeInstead && (
        <button
          type="button"
          onClick={onTypeInstead}
          className="w-fit text-xs text-[var(--cora-text-muted)] underline-offset-2 hover:text-[var(--cora-text)] hover:underline"
        >
          Type instead
        </button>
      )}
    </div>
  );
}
