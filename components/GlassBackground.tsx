"use client";

import { motion } from "framer-motion";

export function GlassBackground() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
      <motion.div
        className="blob absolute -left-24 top-[-10%] h-[420px] w-[420px] rounded-full opacity-40"
        style={{
          background:
            "radial-gradient(circle, rgba(158,197,232,0.5) 0%, transparent 70%)",
        }}
        animate={{ x: [0, 30, 0], y: [0, 20, 0] }}
        transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="blob absolute -right-20 top-[20%] h-[380px] w-[380px] rounded-full opacity-35"
        style={{
          background:
            "radial-gradient(circle, rgba(184,180,232,0.45) 0%, transparent 70%)",
        }}
        animate={{ x: [0, -25, 0], y: [0, 30, 0] }}
        transition={{ duration: 24, repeat: Infinity, ease: "easeInOut", delay: 2 }}
      />
      <motion.div
        className="blob absolute bottom-[-5%] left-[30%] h-[360px] w-[360px] rounded-full opacity-30"
        style={{
          background:
            "radial-gradient(circle, rgba(143,212,184,0.4) 0%, transparent 70%)",
        }}
        animate={{ x: [0, 20, 0], y: [0, -15, 0] }}
        transition={{ duration: 22, repeat: Infinity, ease: "easeInOut", delay: 4 }}
      />
    </div>
  );
}
