"use client";

import { motion } from "framer-motion";
import { DEMO_SUGGESTION } from "./Onboarding";

export const BRIEFING_SUGGESTION = "What do I have today?";

type DemoSuggestionsProps = {
  onSelect: (text: string) => void;
  visible: boolean;
};

export function DemoSuggestions({ onSelect, visible }: DemoSuggestionsProps) {
  if (!visible) return null;

  const suggestions = [
    { label: "Email", text: DEMO_SUGGESTION },
    { label: "Briefing", text: BRIEFING_SUGGESTION },
  ];

  return (
    <motion.div
      className="pointer-events-auto fixed bottom-28 left-1/2 z-30 flex w-[min(400px,calc(100vw-2rem))] -translate-x-1/2 flex-col gap-2"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
    >
      {suggestions.map((item) => (
        <button
          key={item.label}
          type="button"
          onClick={() => onSelect(item.text)}
          className="glass-sheet w-full rounded-[20px] px-4 py-3 text-left text-sm leading-snug text-[var(--cora-text)] transition hover:bg-white/70"
        >
          <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--cora-blue)]">
            {item.label}
          </span>
          <span className="mt-1 block opacity-90">&ldquo;{item.text}&rdquo;</span>
        </button>
      ))}
    </motion.div>
  );
}
