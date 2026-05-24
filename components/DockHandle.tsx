"use client";

import { motion } from "framer-motion";
import type { DockEdge } from "@/lib/types";

type DockHandleProps = {
  edge: DockEdge;
  onRestore: () => void;
};

export function DockHandle({ edge, onRestore }: DockHandleProps) {
  if (!edge) return null;

  const positionClasses: Record<NonNullable<DockEdge>, string> = {
    left: "left-0 top-1/2 -translate-y-1/2 rounded-r-2xl",
    right: "right-0 top-1/2 -translate-y-1/2 rounded-l-2xl",
    top: "top-0 left-1/2 -translate-x-1/2 rounded-b-2xl",
    bottom: "bottom-0 left-1/2 -translate-x-1/2 rounded-t-2xl",
  };

  const isVertical = edge === "left" || edge === "right";

  return (
    <motion.button
      type="button"
      onClick={onRestore}
      className={`glass-panel fixed z-40 flex items-center justify-center transition hover:bg-white/70 ${positionClasses[edge]}`}
      style={{
        width: isVertical ? 32 : 64,
        height: isVertical ? 64 : 32,
      }}
      initial={{ opacity: 0, x: edge === "left" ? -8 : edge === "right" ? 8 : 0 }}
      animate={{ opacity: 1, x: 0 }}
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.96 }}
      aria-label="Show Cora"
    >
      <span
        className="rounded-full"
        style={{
          width: 12,
          height: 12,
          background:
            "linear-gradient(135deg, var(--cora-cyan), var(--cora-lavender))",
          boxShadow: "0 0 12px rgba(126,200,227,0.5)",
        }}
      />
    </motion.button>
  );
}
