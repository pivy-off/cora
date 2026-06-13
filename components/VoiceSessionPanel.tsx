"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import type { ConversationTurn, VoiceSessionPhase } from "@/lib/types";
import { Waveform } from "./Waveform";

type VoiceSessionPanelProps = {
  phase: VoiceSessionPhase;
  liveTranscript: string | null;
  conversationTurns: ConversationTurn[];
  fallbackMessage?: string | null;
  onSubmitText: (text: string) => void;
  onTryAgain: () => void;
};

function statusLabel(phase: VoiceSessionPhase): string | null {
  switch (phase) {
    case "listening":
      return "Listening";
    case "thinking":
      return "Thinking";
    case "speaking":
      return "Speaking";
    case "ready":
      return "Ready";
    case "greeting":
      return "Speaking";
    case "fallback":
      return null;
    default:
      return null;
  }
}

export function VoiceSessionPanel({
  phase,
  liveTranscript,
  conversationTurns,
  fallbackMessage,
  onSubmitText,
  onTryAgain,
}: VoiceSessionPanelProps) {
  const [typedValue, setTypedValue] = useState("");
  const label = statusLabel(phase);
  const showThread = conversationTurns.length > 0 || phase === "listening" || phase === "thinking";

  const handleSend = () => {
    const trimmed = typedValue.trim();
    if (!trimmed) return;
    setTypedValue("");
    onSubmitText(trimmed);
  };

  return (
    <motion.div
      className="fixed z-40"
      style={{
        left: "max(1.5rem, env(safe-area-inset-left))",
        right: "calc(var(--cora-orb-size) + 2.5rem)",
        bottom: "calc(5.75rem + env(safe-area-inset-bottom))",
      }}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 12 }}
    >
      <div className="glass-panel rounded-[24px] p-4">
        {label && phase !== "fallback" && (
          <div className="mb-3 flex items-center gap-3">
            {(phase === "listening" || phase === "speaking") && (
              <Waveform
                active={phase === "listening" || phase === "speaking"}
                variant={phase === "speaking" ? "speak" : "listen"}
                bars={phase === "listening" ? 7 : 5}
                size="md"
                className="h-5"
              />
            )}
            {phase === "thinking" && (
              <span className="flex gap-1">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="h-1 w-1 animate-pulse rounded-full bg-[var(--cora-lavender)]"
                    style={{ animationDelay: `${i * 0.2}s` }}
                  />
                ))}
              </span>
            )}
            {phase === "ready" && (
              <span className="h-2 w-2 rounded-full bg-[var(--cora-warm-deep)] opacity-70" />
            )}
            <p className="text-xs font-medium uppercase tracking-wide text-[var(--cora-text-muted)]">
              {label}
            </p>
          </div>
        )}

        {phase === "fallback" && fallbackMessage && (
          <p className="mb-3 text-sm leading-relaxed text-[var(--cora-text)]">
            {fallbackMessage}
          </p>
        )}

        {showThread && (
          <div className="mb-3 max-h-[min(40vh,220px)] space-y-2 overflow-y-auto">
            <AnimatePresence initial={false}>
              {conversationTurns.map((turn, i) => (
                <motion.div
                  key={`${turn.role}-${i}-${turn.text.slice(0, 12)}`}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={
                    turn.role === "user"
                      ? "cora-session-bubble-user rounded-xl border border-white/35 px-3 py-2"
                      : "cora-session-bubble-cora rounded-xl border px-3 py-2"
                  }
                >
                  <p className="text-sm leading-relaxed text-[var(--cora-text)]">
                    {turn.text}
                  </p>
                </motion.div>
              ))}
            </AnimatePresence>

            {(phase === "listening" || phase === "thinking") && (
              <div className="cora-session-live min-h-[2rem] rounded-xl border border-white/40 px-3 py-2">
                {liveTranscript ? (
                  <p className="text-sm leading-relaxed text-[var(--cora-text)]">
                    {liveTranscript}
                    {phase === "listening" && (
                      <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-[var(--cora-warm-deep)] align-middle opacity-80" />
                    )}
                  </p>
                ) : (
                  <p className="text-sm italic text-[var(--cora-text-muted)]">
                    {phase === "listening" ? "…" : "…"}
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        <textarea
          className="min-h-[56px] w-full resize-none rounded-xl border border-white/50 bg-white/35 px-3 py-2 text-sm leading-relaxed focus:border-[var(--cora-lavender)] focus:outline-none"
          value={typedValue}
          onChange={(e) => setTypedValue(e.target.value)}
          placeholder="What's on your mind…"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSend();
            }
          }}
        />

        {phase === "fallback" && (
          <div className="mt-2">
            <button
              type="button"
              onClick={onTryAgain}
              className="text-sm text-[var(--cora-blue)] underline-offset-2 hover:underline"
            >
              Try again
            </button>
          </div>
        )}
      </div>
    </motion.div>
  );
}
