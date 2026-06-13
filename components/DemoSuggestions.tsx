"use client";

import { memo } from "react";
import { motion } from "framer-motion";
import { HOME_QUICK_SUGGESTIONS, CORA_MODES } from "@/lib/coraModes";

type DemoSuggestionsProps = {
  onSelect: (text: string) => void;
  visible: boolean;
};

function DemoSuggestionsInner({ onSelect, visible }: DemoSuggestionsProps) {
  if (!visible) return null;

  const modeLabel = (id: string) =>
    CORA_MODES.find((m) => m.id === id)?.label ?? id;

  return (
    <motion.div
      className="pointer-events-auto fixed bottom-[7.5rem] left-1/2 z-30 grid w-[min(400px,calc(100vw-2rem))] -translate-x-1/2 grid-cols-2 gap-2"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: [0.25, 0.1, 0.25, 1] }}
    >
      {HOME_QUICK_SUGGESTIONS.map((item) => (
        <button
          key={item.mode}
          type="button"
          onClick={() => onSelect(item.text)}
          className="glass-sheet group rounded-[var(--cora-radius-sm)] px-3.5 py-3 text-left transition hover:bg-white/55"
        >
          <span className="cora-label text-[9px] opacity-80">{modeLabel(item.mode)}</span>
          <span className="mt-1.5 block text-[12px] leading-snug tracking-[-0.01em] text-[var(--cora-text-secondary)] group-hover:text-[var(--cora-text)]">
            {item.text}
          </span>
        </button>
      ))}
    </motion.div>
  );
}

export const DemoSuggestions = memo(DemoSuggestionsInner);
