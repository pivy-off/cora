"use client";

import { memo } from "react";
import { motion } from "framer-motion";

function GlassBackgroundInner() {
  return (
    <>
      <div
        className="pointer-events-none fixed inset-0 overflow-hidden"
        aria-hidden
      >
        <div
          className="absolute inset-0 opacity-[0.4]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 50% -5%, rgba(255,255,255,0.85) 0%, transparent 55%)",
          }}
        />
        {/* Slow, blurred translucent light fields — depth without clutter */}
        <motion.div
          className="cora-light-field -left-28 top-[-12%] h-[460px] w-[460px] opacity-[0.3]"
          style={{
            position: "absolute",
            background:
              "radial-gradient(circle, rgba(232,196,184,0.42) 0%, rgba(158,197,232,0.15) 45%, transparent 68%)",
          }}
          animate={{ x: [0, 26, 0], y: [0, 18, 0], scale: [1, 1.05, 1] }}
          transition={{ duration: 34, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          className="cora-light-field -right-24 top-[16%] h-[420px] w-[420px] opacity-[0.26]"
          style={{
            position: "absolute",
            background:
              "radial-gradient(circle, rgba(184,180,232,0.44) 0%, rgba(232,196,184,0.12) 50%, transparent 68%)",
          }}
          animate={{ x: [0, -22, 0], y: [0, 26, 0], scale: [1, 1.06, 1] }}
          transition={{ duration: 40, repeat: Infinity, ease: "easeInOut", delay: 4 }}
        />
        <motion.div
          className="cora-light-field bottom-[-10%] left-[26%] h-[400px] w-[400px] opacity-[0.24]"
          style={{
            position: "absolute",
            background:
              "radial-gradient(circle, rgba(143,212,184,0.42) 0%, transparent 68%)",
          }}
          animate={{ x: [0, 18, 0], y: [0, -14, 0], scale: [1, 1.04, 1] }}
          transition={{ duration: 36, repeat: Infinity, ease: "easeInOut", delay: 8 }}
        />
        <motion.div
          className="cora-light-field left-[42%] top-[38%] h-[300px] w-[300px] opacity-[0.16]"
          style={{
            position: "absolute",
            background:
              "radial-gradient(circle, rgba(255,255,255,0.6) 0%, transparent 70%)",
          }}
          animate={{ x: [0, -14, 0], y: [0, 12, 0] }}
          transition={{ duration: 30, repeat: Infinity, ease: "easeInOut", delay: 2 }}
        />
      </div>
      <div className="cora-vignette" aria-hidden />
      <div className="cora-grain" aria-hidden />
    </>
  );
}

export const GlassBackground = memo(GlassBackgroundInner);
