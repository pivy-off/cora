"use client";

import { memo } from "react";
import { motion } from "framer-motion";

function GlassBackgroundInner() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
      <div
        className="absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage:
            "radial-gradient(circle at 50% 0%, rgba(255,255,255,0.8) 0%, transparent 55%)",
        }}
      />
      <motion.div
        className="blob absolute -left-28 top-[-12%] h-[440px] w-[440px] rounded-full opacity-[0.28]"
        style={{
          background:
            "radial-gradient(circle, rgba(232,196,184,0.4) 0%, rgba(158,197,232,0.15) 45%, transparent 68%)",
        }}
        animate={{ x: [0, 24, 0], y: [0, 16, 0] }}
        transition={{ duration: 26, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="blob absolute -right-24 top-[18%] h-[400px] w-[400px] rounded-full opacity-[0.24]"
        style={{
          background:
            "radial-gradient(circle, rgba(184,180,232,0.42) 0%, rgba(232,196,184,0.12) 50%, transparent 68%)",
        }}
        animate={{ x: [0, -20, 0], y: [0, 24, 0] }}
        transition={{ duration: 30, repeat: Infinity, ease: "easeInOut", delay: 3 }}
      />
      <motion.div
        className="blob absolute bottom-[-8%] left-[28%] h-[380px] w-[380px] rounded-full opacity-[0.24]"
        style={{
          background:
            "radial-gradient(circle, rgba(143,212,184,0.45) 0%, transparent 68%)",
        }}
        animate={{ x: [0, 16, 0], y: [0, -12, 0] }}
        transition={{ duration: 28, repeat: Infinity, ease: "easeInOut", delay: 6 }}
      />
    </div>
  );
}

export const GlassBackground = memo(GlassBackgroundInner);
