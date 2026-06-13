"use client";

import { memo } from "react";
import { motion } from "framer-motion";
import { CORA_MODES, MODE_EXAMPLE_UTTERANCES, type CoraModeId } from "@/lib/coraModes";

type CoraModeHintsProps = {
  visible: boolean;
  onSelect: (text: string) => void;
};

function CoraModeHintsInner({ visible, onSelect }: CoraModeHintsProps) {
  if (!visible) return null;

  return (
    <motion.div
      className="pointer-events-auto fixed left-1/2 z-20 w-[min(420px,calc(100vw-2rem))] -translate-x-1/2"
      style={{ top: "calc(44% + 3.25rem)" }}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.15 }}
    >
      <div className="flex gap-1.5 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {CORA_MODES.map((mode) => (
          <button
            key={mode.id}
            type="button"
            onClick={() => onSelect(MODE_EXAMPLE_UTTERANCES[mode.id as CoraModeId])}
            className="glass-pill shrink-0 rounded-full px-3 py-1.5 text-left transition hover:bg-white/70"
            title={MODE_EXAMPLE_UTTERANCES[mode.id as CoraModeId]}
          >
            <span className="block text-[10px] font-semibold uppercase tracking-wide text-[var(--cora-lavender)]">
              {mode.label}
            </span>
            <span className="mt-0.5 block text-[11px] text-[var(--cora-text-muted)]">
              {mode.hint}
            </span>
          </button>
        ))}
      </div>
    </motion.div>
  );
}

export const CoraModeHints = memo(CoraModeHintsInner);
