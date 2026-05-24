"use client";

import { motion } from "framer-motion";
import { useState } from "react";
import { DEMO_SUGGESTION } from "./Onboarding";

type TextFallbackProps = {
  onSubmit: (text: string) => void;
  onClose: () => void;
};

export function TextFallback({ onSubmit, onClose }: TextFallbackProps) {
  const [value, setValue] = useState(DEMO_SUGGESTION);

  return (
    <motion.div
      className="fixed bottom-24 left-1/2 z-40 w-[min(420px,calc(100vw-1.5rem))] -translate-x-1/2"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
    >
      <div className="glass-panel rounded-[24px] p-4">
        <p className="mb-2 text-xs font-medium text-[var(--cora-text-muted)]">
          Type your command
        </p>
        <textarea
          className="min-h-[88px] w-full resize-none rounded-xl border border-white/50 bg-white/35 px-3 py-2 text-sm leading-relaxed focus:border-[var(--cora-cyan)] focus:outline-none"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          autoFocus
        />
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl px-3 py-1.5 text-sm text-[var(--cora-text-muted)]">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => value.trim() && onSubmit(value.trim())}
            className="glass-button-primary rounded-xl px-4 py-1.5 text-sm font-medium"
          >
            Run
          </button>
        </div>
      </div>
    </motion.div>
  );
}
