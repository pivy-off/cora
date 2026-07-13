"use client";

import { motion } from "framer-motion";
import { useState } from "react";

type TextFallbackProps = {
  message?: string | null;
  onSubmit: (text: string) => void;
  onTryAgain: () => void;
  onClose: () => void;
};

export function TextFallback({
  message,
  onSubmit,
  onTryAgain,
  onClose,
}: TextFallbackProps) {
  const [value, setValue] = useState("");

  const handleSubmit = () => {
    const trimmed = value.trim();
    if (!trimmed) return;
    onSubmit(trimmed);
  };

  return (
    <motion.div
      className="fixed z-40"
      style={{
        left: "max(1.5rem, env(safe-area-inset-left))",
        right: "calc(var(--cora-orb-size) + 2.5rem)",
        bottom: "calc(5.75rem + env(safe-area-inset-bottom))",
      }}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
    >
      <div className="glass-panel rounded-[24px] p-4">
        {message && (
          <p className="mb-3 text-sm leading-relaxed text-[var(--cora-text)]">
            {message}
          </p>
        )}
        <label className="mb-2 block text-xs font-medium text-[var(--cora-text-muted)]">
          Type your command
        </label>
        <textarea
          className="min-h-[88px] w-full resize-none rounded-xl border border-white/50 bg-white/35 px-3 py-2 text-sm leading-relaxed focus:border-[var(--cora-cyan)] focus:outline-none"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Tell Cora what to do…"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              handleSubmit();
            }
          }}
          autoFocus
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onTryAgain}
            className="glass-button-primary rounded-xl px-4 py-1.5 text-sm font-medium"
          >
            Try again
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-3 py-1.5 text-sm text-[var(--cora-text-muted)]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={!value.trim()}
              className="glass-button-primary rounded-xl px-4 py-1.5 text-sm font-medium disabled:opacity-40"
            >
              Send
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
