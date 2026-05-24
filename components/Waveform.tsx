"use client";

import { motion } from "framer-motion";

type WaveformProps = {
  active?: boolean;
  bars?: number;
  variant?: "listen" | "speak" | "idle";
  className?: string;
};

export function Waveform({
  active = true,
  bars = 5,
  variant = "listen",
  className = "",
}: WaveformProps) {
  const baseHeight = variant === "speak" ? 10 : 8;

  return (
    <div
      className={`flex items-center justify-center gap-[2.5px] ${className}`}
      aria-hidden
    >
      {Array.from({ length: bars }).map((_, i) => (
        <motion.span
          key={i}
          className="w-[2.5px] rounded-full bg-white/85"
          style={{ height: baseHeight }}
          animate={
            active
              ? {
                  height:
                    variant === "speak"
                      ? [baseHeight, 12 + (i % 2) * 5, baseHeight + 2, 14, baseHeight]
                      : [baseHeight, 11 + (i % 3) * 3, baseHeight, 13 - (i % 2) * 2, baseHeight],
                  opacity: [0.55, 0.95, 0.7, 1, 0.55],
                }
              : { height: baseHeight - 2, opacity: 0.4 }
          }
          transition={{
            duration: variant === "speak" ? 0.65 : 0.95,
            repeat: active ? Infinity : 0,
            delay: i * 0.12,
            ease: [0.45, 0, 0.55, 1],
          }}
        />
      ))}
    </div>
  );
}
