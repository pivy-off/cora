"use client";

import { AnimatePresence, motion } from "framer-motion";

type OrbStatusProps = {
  label: string | null;
};

export function OrbStatus({ label }: OrbStatusProps) {
  return (
    <AnimatePresence>
      {label && (
        <motion.p
          key={label}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="glass-pill pointer-events-none fixed bottom-[calc(5.5rem+var(--cora-orb-size))] left-1/2 z-40 -translate-x-1/2 whitespace-nowrap px-4 py-1.5 text-[13px] font-medium tracking-[-0.01em] text-[var(--cora-text-secondary)]"
          role="status"
        >
          {label}
        </motion.p>
      )}
    </AnimatePresence>
  );
}
