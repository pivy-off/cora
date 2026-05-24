"use client";

import { motion } from "framer-motion";
import { useState } from "react";

type ClarifyCardProps = {
  question: string;
  onSubmit: (answer: string) => void;
  onCancel: () => void;
};

export function ClarifyCard({ question, onSubmit, onCancel }: ClarifyCardProps) {
  const [answer, setAnswer] = useState("");

  return (
    <motion.div
      className="fixed bottom-28 left-1/2 z-40 w-[min(380px,calc(100vw-1.5rem))] -translate-x-1/2"
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <div className="glass-panel rounded-[24px] p-5">
        <p className="text-sm font-medium text-[var(--cora-text)]">{question}</p>
        <input
          className="mt-3 w-full rounded-xl border border-white/50 bg-white/40 px-3 py-2.5 text-sm focus:border-[var(--cora-cyan)] focus:outline-none"
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="Your message…"
          autoFocus
          onKeyDown={(e) => {
            if (e.key === "Enter" && answer.trim()) onSubmit(answer.trim());
          }}
        />
        <div className="mt-3 flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="text-sm text-[var(--cora-text-muted)]">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => answer.trim() && onSubmit(answer.trim())}
            className="glass-button-primary rounded-xl px-4 py-2 text-sm font-medium"
          >
            Continue
          </button>
        </div>
      </div>
    </motion.div>
  );
}
