"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import type { DockEdge, OrbVisualState } from "@/lib/types";
import { Waveform } from "./Waveform";

const ORB_SIZE = 52; /* matches --cora-orb-size */
const EDGE_THRESHOLD = 24;
const HIDE_THRESHOLD = 8;

type CoraOrbProps = {
  visualState: OrbVisualState;
  hidden: boolean;
  initialPosition: { x: number; y: number } | null;
  onTap: () => void;
  onPositionChange: (pos: { x: number; y: number }) => void;
  onDock: (edge: DockEdge) => void;
  onHide: (edge: DockEdge) => void;
  disabled?: boolean;
  onCancelListen?: () => void;
};

function getDefaultPosition(): { x: number; y: number } {
  if (typeof window === "undefined") return { x: 100, y: 100 };
  return {
    x: window.innerWidth - ORB_SIZE - 28,
    y: window.innerHeight - ORB_SIZE - 140,
  };
}

function detectEdge(x: number, y: number): DockEdge {
  if (typeof window === "undefined") return null;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const distances = {
    left: x,
    right: w - x - ORB_SIZE,
    top: y,
    bottom: h - y - ORB_SIZE,
  };
  const min = Math.min(...Object.values(distances));
  if (min > EDGE_THRESHOLD) return null;
  const entries = Object.entries(distances) as [DockEdge & string, number][];
  return entries.reduce((a, b) => (a[1] < b[1] ? a : b))[0] as DockEdge;
}

export function CoraOrb({
  visualState,
  hidden,
  initialPosition,
  onTap,
  onPositionChange,
  onDock,
  onHide,
  disabled = false,
  onCancelListen,
}: CoraOrbProps) {
  const [pos, setPos] = useState(initialPosition ?? getDefaultPosition());
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const moved = useRef(false);

  useEffect(() => {
    if (initialPosition) setPos(initialPosition);
  }, [initialPosition]);

  useEffect(() => {
    const onResize = () => {
      setPos((p) => ({
        x: Math.min(p.x, window.innerWidth - ORB_SIZE - 8),
        y: Math.min(p.y, window.innerHeight - ORB_SIZE - 8),
      }));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const clamp = useCallback((x: number, y: number) => {
    const maxX = window.innerWidth - ORB_SIZE;
    const maxY = window.innerHeight - ORB_SIZE;
    return { x: Math.max(0, Math.min(x, maxX)), y: Math.max(0, Math.min(y, maxY)) };
  }, []);

  const snapToEdge = useCallback((x: number, y: number) => {
    const edge = detectEdge(x, y);
    if (!edge) return { x, y };
    const w = window.innerWidth;
    const h = window.innerHeight;
    switch (edge) {
      case "left":
        return { x: 4, y };
      case "right":
        return { x: w - ORB_SIZE - 4, y };
      case "top":
        return { x, y: 4 };
      case "bottom":
        return { x, y: h - ORB_SIZE - 4 };
      default:
        return { x, y };
    }
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (disabled) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStart.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
    moved.current = false;
    setIsDragging(true);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragStart.current || !isDragging) return;
    const dx = e.clientX - dragStart.current.x;
    const dy = e.clientY - dragStart.current.y;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved.current = true;
    setPos(clamp(dragStart.current.px + dx, dragStart.current.py + dy));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!dragStart.current) return;
    e.currentTarget.releasePointerCapture(e.pointerId);
    setIsDragging(false);

    const edge = detectEdge(pos.x, pos.y);
    const distances = {
      left: pos.x,
      right: window.innerWidth - pos.x - ORB_SIZE,
      top: pos.y,
      bottom: window.innerHeight - pos.y - ORB_SIZE,
    };
    const minDist = Math.min(...Object.values(distances));

    if (edge && minDist <= HIDE_THRESHOLD) {
      onHide(edge);
      dragStart.current = null;
      return;
    }

    if (edge && minDist <= EDGE_THRESHOLD) {
      const snapped = snapToEdge(pos.x, pos.y);
      setPos(snapped);
      onPositionChange(snapped);
      onDock(edge);
    } else {
      onPositionChange(pos);
      onDock(null);
    }

    if (!moved.current && !disabled) {
      if (visualState === "listening" && onCancelListen) onCancelListen();
      else onTap();
    }
    dragStart.current = null;
  };

  if (hidden) return null;

  const glowIntensity =
    visualState === "listening" ? 1.4 : visualState === "speaking" ? 1.2 : 1;

  return (
    <motion.div
      className="fixed z-50 touch-none select-none"
      style={{ left: pos.x, top: pos.y, width: ORB_SIZE, height: ORB_SIZE }}
      animate={{ scale: isDragging ? 1.08 : visualState === "listening" ? [1, 1.05, 1] : 1 }}
      transition={
        isDragging
          ? { type: "spring", stiffness: 420, damping: 26 }
          : visualState === "listening"
            ? { duration: 1.5, repeat: Infinity, ease: "easeInOut" }
            : { type: "spring", stiffness: 300, damping: 24 }
      }
    >
      {(visualState === "listening" || visualState === "speaking") && (
        <>
          <motion.span
            className="pointer-events-none absolute inset-0 rounded-full border border-white/60"
            animate={{ scale: [1, 1.5], opacity: [0.5, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
          />
          <motion.span
            className="pointer-events-none absolute inset-0 rounded-full border border-[var(--cora-cyan)]/40"
            animate={{ scale: [1, 1.25], opacity: [0.35, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut", delay: 0.3 }}
          />
        </>
      )}

      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        disabled={disabled}
        className={`relative flex h-full w-full items-center justify-center overflow-hidden rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cora-cyan)]/40 disabled:opacity-50 ${
          visualState === "idle" && !isDragging ? "orb-breathe" : ""
        }`}
        style={{
          background:
            "linear-gradient(155deg, rgba(255,255,255,0.92) 0%, rgba(168,210,240,0.62) 42%, rgba(196,188,232,0.48) 100%)",
          backdropFilter: "blur(24px) saturate(1.5)",
          WebkitBackdropFilter: "blur(24px) saturate(1.5)",
          border: "1px solid rgba(255,255,255,0.82)",
          boxShadow:
            visualState === "idle"
              ? undefined
              : `var(--cora-shadow-orb), 0 0 ${36 * glowIntensity}px rgba(126,200,227,0.38)`,
        }}
        aria-label={visualState === "listening" ? "Cora is listening" : "Tap Cora"}
      >
        <span
          className="pointer-events-none absolute inset-[2px] rounded-full"
          style={{
            background:
              "linear-gradient(180deg, rgba(255,255,255,0.55) 0%, transparent 52%)",
          }}
        />
        {visualState === "thinking" && (
          <motion.div
            className="pointer-events-none absolute inset-0 rounded-full opacity-40"
            style={{
              background:
                "conic-gradient(from 0deg, transparent, rgba(255,255,255,0.8), transparent)",
            }}
            animate={{ rotate: 360 }}
            transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
          />
        )}

        <AnimatePresence mode="wait">
          {visualState === "done" ? (
            <motion.svg
              key="check"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="relative z-10 h-6 w-6 text-white drop-shadow"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
            </motion.svg>
          ) : visualState === "thinking" ? (
            <motion.div key="dots" className="relative z-10 flex gap-1">
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  className="h-1.5 w-1.5 rounded-full bg-white/95"
                  animate={{ opacity: [0.4, 1, 0.4] }}
                  transition={{ duration: 0.8, repeat: Infinity, delay: i * 0.2 }}
                />
              ))}
            </motion.div>
          ) : visualState === "listening" || visualState === "speaking" ? (
            <motion.div key="wave" className="relative z-10">
              <Waveform active variant={visualState === "speaking" ? "speak" : "listen"} />
            </motion.div>
          ) : (
            <motion.div
              key="idle"
              className="relative z-10 flex flex-col items-center gap-0.5"
            >
              <span className="h-2 w-2 rounded-full bg-white/90 shadow-sm" />
              <span className="h-[3px] w-3 rounded-full bg-white/50" />
            </motion.div>
          )}
        </AnimatePresence>
      </button>
    </motion.div>
  );
}
