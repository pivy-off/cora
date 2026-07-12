"use client";

import { motion } from "framer-motion";
import { useState } from "react";

type ClarifyCardProps = {
  question: string;
  onSubmit: (answer: string) => void;
  onCancel: () => void;
  inputMode?: "text" | "email" | "yes_no";
  placeholder?: string;
  onVoiceHint?: () => void;
};

export function ClarifyCard({
  question,
  onSubmit,
  onCancel,
  inputMode = "text",
  placeholder = "Your message…",
  onVoiceHint,
}: ClarifyCardProps) {
  const [answer, setAnswer] = useState("");

  if (inputMode === "yes_no") {
    return (
      <motion.div
        className="fixed bottom-28 left-1/2 z-40 w-[min(380px,calc(100vw-1.5rem))] -translate-x-1/2"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="glass-card rounded-[var(--cora-radius)] p-5">
          <p className="text-sm leading-relaxed text-[var(--cora-text)]">{question}</p>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={() => onSubmit("yes")}
              className="glass-button-primary flex-1 rounded-full py-2.5 text-sm font-semibold"
            >
              Yes
            </button>
            <button
              type="button"
              onClick={() => onSubmit("no")}
              className="glass-button-secondary flex-1 rounded-2xl py-2.5 text-sm font-medium"
            >
              No, different email
            </button>
          </div>
          <p className="mt-3 text-center text-[11px] text-[var(--cora-text-muted)]">
            Or say yes / no after tapping the orb
          </p>
          <button
            type="button"
            onClick={onCancel}
            className="mt-2 w-full py-2 text-sm text-[var(--cora-text-muted)]"
          >
            Cancel
          </button>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      className="fixed bottom-28 left-1/2 z-40 w-[min(380px,calc(100vw-1.5rem))] -translate-x-1/2"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="glass-card rounded-[var(--cora-radius)] p-5">
        <p className="text-sm leading-relaxed text-[var(--cora-text)]">{question}</p>
        <input
          type={inputMode === "email" ? "email" : "text"}
          className="mt-3 w-full rounded-xl border border-white/50 bg-white/40 px-3 py-2.5 text-sm focus:border-[var(--cora-cyan)] focus:outline-none"
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder={placeholder}
          autoFocus
          autoComplete={inputMode === "email" ? "email" : "off"}
          onKeyDown={(e) => {
            if (e.key === "Enter" && answer.trim()) onSubmit(answer.trim());
          }}
        />
        <div className="mt-3 flex items-center justify-end gap-2">
          {onVoiceHint && (
            <button
              type="button"
              onClick={onVoiceHint}
              className="mr-auto rounded-full px-2 py-2 text-xs font-medium text-[var(--cora-blue)]"
            >
              Use voice
            </button>
          )}
          <button
            type="button"
            onClick={onCancel}
            className="rounded-full px-3 py-2.5 text-sm text-[var(--cora-text-muted)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => answer.trim() && onSubmit(answer.trim())}
            className="glass-button-primary rounded-full px-5 py-2.5 text-sm font-medium"
          >
            Continue
          </button>
        </div>
      </div>
    </motion.div>
  );
}
