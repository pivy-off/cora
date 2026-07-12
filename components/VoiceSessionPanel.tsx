"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState } from "react";
import type { VoiceSessionPhase } from "@/lib/types";
import { Waveform } from "./Waveform";

type VoiceSessionPanelProps = {
  phase: VoiceSessionPhase;
  liveTranscript: string | null;
  sessionCoraLine: string | null;
  sessionContextLine: string | null;
  readyHint: string | null;
  fallbackMessage?: string | null;
  onSubmitText: (text: string) => void;
  onTryAgain: () => void;
};

function phaseLabel(
  phase: VoiceSessionPhase,
  readyHint: string | null
): string | null {
  switch (phase) {
    case "listening":
      return readyHint ?? "I'm listening";
    case "understanding":
      return "Got that";
    case "thinking":
      return "Working that out…";
    case "speaking":
      return null;
    case "ready":
      return readyHint;
    case "greeting":
      return null;
    case "fallback":
      return null;
    default:
      return null;
  }
}

export function VoiceSessionPanel({
  phase,
  liveTranscript,
  sessionCoraLine,
  sessionContextLine,
  readyHint,
  fallbackMessage,
  onSubmitText,
  onTryAgain,
}: VoiceSessionPanelProps) {
  const [typedValue, setTypedValue] = useState("");
  const label = phaseLabel(phase, readyHint);
  const showWaveform =
    phase === "listening" ||
    phase === "speaking" ||
    phase === "understanding" ||
    phase === "thinking";
  const showHeard =
    (phase === "listening" || phase === "understanding") && liveTranscript;
  const showCoraLine =
    sessionCoraLine &&
    (phase === "speaking" ||
      phase === "thinking" ||
      phase === "ready" ||
      phase === "listening" ||
      phase === "understanding" ||
      phase === "fallback" ||
      phase === "greeting");
  const showContext =
    sessionContextLine &&
    !showHeard &&
    (phase === "speaking" ||
      phase === "thinking" ||
      phase === "ready" ||
      phase === "listening" ||
      phase === "fallback");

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
      <div className="glass-panel cora-voice-surface rounded-[24px] p-4">
        <div className="mb-3 flex min-h-[1.25rem] items-center gap-3">
          {showWaveform && (
            <Waveform
              active
              variant={
                phase === "speaking"
                  ? "speak"
                  : "listen"
              }
              bars={phase === "listening" ? 7 : 5}
              size="md"
              className="h-5 shrink-0"
            />
          )}
          {phase === "thinking" && !showWaveform && (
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
          {label && (
            <p className="text-xs font-medium tracking-wide text-[var(--cora-text-muted)]">
              {label}
            </p>
          )}
        </div>

        <div className="cora-voice-stage mb-3 min-h-[4.5rem] space-y-2">
          <AnimatePresence mode="popLayout">
            {showHeard && (
              <motion.p
                key="heard"
                className="cora-voice-heard text-sm leading-relaxed"
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.72 }}
                exit={{ opacity: 0 }}
              >
                heard: &ldquo;{liveTranscript}&rdquo;
                {phase === "listening" && (
                  <span className="ml-0.5 inline-block h-3.5 w-0.5 animate-pulse bg-[var(--cora-warm-deep)] align-middle opacity-60" />
                )}
              </motion.p>
            )}

            {showCoraLine && (
              <motion.p
                key={`cora-${sessionCoraLine.slice(0, 24)}`}
                className="cora-voice-cora-line text-[1.05rem] leading-relaxed text-[var(--cora-text)]"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                {sessionCoraLine}
              </motion.p>
            )}

            {showContext && (
              <motion.p
                key={`ctx-${sessionContextLine.slice(0, 24)}`}
                className="cora-voice-context text-xs leading-relaxed"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                you said: &ldquo;{sessionContextLine}&rdquo;
              </motion.p>
            )}

            {phase === "fallback" && fallbackMessage && (
              <motion.p
                key="fallback"
                className="text-sm leading-relaxed text-[var(--cora-text)]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              >
                {fallbackMessage}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        <textarea
          className="cora-voice-input min-h-[44px] w-full resize-none rounded-xl border border-white/30 bg-white/20 px-3 py-2 text-sm leading-relaxed text-[var(--cora-text-muted)] placeholder:text-[var(--cora-text-muted)]/70 focus:border-[var(--cora-lavender)] focus:bg-white/30 focus:text-[var(--cora-text)] focus:outline-none"
          value={typedValue}
          onChange={(e) => setTypedValue(e.target.value)}
          placeholder="Type if voice misses you"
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
