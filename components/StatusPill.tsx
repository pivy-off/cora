"use client";

import { AnimatePresence, motion } from "framer-motion";

type StatusPillProps = {
  message: string | null;
};

export function StatusPill({ message }: StatusPillProps) {
  return (
    <AnimatePresence>
      {message && (
        <motion.p
          key={message}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="glass-pill pointer-events-none fixed left-1/2 top-[max(1.25rem,env(safe-area-inset-top))] z-30 -translate-x-1/2 px-4 py-2 text-sm font-medium text-[var(--cora-text)]"
          role="status"
          aria-live="polite"
        >
          {message}
        </motion.p>
      )}
    </AnimatePresence>
  );
}
