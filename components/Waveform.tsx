"use client";

import { motion } from "framer-motion";

type WaveformProps = {
  active?: boolean;
  bars?: number;
  variant?: "listen" | "speak" | "idle";
  className?: string;
  size?: "sm" | "md";
};

/** Organic bar heights — asymmetric, human rhythm */
const LISTEN_PATTERNS = [
  [0.45, 0.85, 0.55, 1, 0.7, 0.9, 0.5],
  [0.6, 0.95, 0.65, 0.8, 1, 0.55, 0.75],
  [0.5, 0.7, 1, 0.6, 0.85, 0.45, 0.8],
];

const SPEAK_PATTERNS = [
  [0.55, 0.9, 0.65, 0.95, 0.6, 0.85, 0.7],
  [0.7, 0.55, 0.95, 0.75, 0.9, 0.65, 0.8],
];

export function Waveform({
  active = true,
  bars = 5,
  variant = "listen",
  className = "",
  size = "sm",
}: WaveformProps) {
  const maxH = size === "md" ? 22 : 14;
  const barW = size === "md" ? 3 : 2.5;
  const gap = size === "md" ? 3 : 2.5;

  const pattern = variant === "speak" ? SPEAK_PATTERNS[0] : LISTEN_PATTERNS[1];
  const indices = Array.from({ length: bars }, (_, i) => i);

  return (
    <div
      className={`flex items-center justify-center ${className}`}
      style={{ gap }}
      aria-hidden
    >
      {indices.map((i) => {
        const scale = pattern[i % pattern.length];
        const peak = Math.max(4, maxH * scale);
        const base = Math.max(3, peak * 0.35);

        return (
          <motion.span
            key={i}
            className="rounded-full"
            style={{
              width: barW,
              height: base,
              background:
                variant === "speak"
                  ? "linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(232,196,184,0.85) 100%)"
                  : "linear-gradient(180deg, rgba(255,255,255,0.95) 0%, rgba(210,200,230,0.8) 100%)",
              boxShadow:
                active && variant === "listen"
                  ? "0 0 6px rgba(232, 196, 184, 0.35)"
                  : active
                    ? "0 0 4px rgba(210, 190, 220, 0.3)"
                    : "none",
            }}
            animate={
              active
                ? {
                    height: [base, peak, base * 0.7, peak * 0.92, base],
                    opacity: [0.5, 0.95, 0.65, 1, 0.55],
                  }
                : { height: base * 0.6, opacity: 0.35 }
            }
            transition={{
              duration: variant === "speak" ? 0.55 + (i % 3) * 0.08 : 0.75 + (i % 4) * 0.12,
              repeat: active ? Infinity : 0,
              delay: i * (variant === "speak" ? 0.07 : 0.11),
              ease: [0.37, 0, 0.2, 1],
            }}
          />
        );
      })}
    </div>
  );
}
