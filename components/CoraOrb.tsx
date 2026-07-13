"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import type { DockEdge, OrbVisualState } from "@/lib/types";
import { Waveform } from "./Waveform";

const ORB_SIZE = 76;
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
  // Center stage — the orb is Cora, not a floating widget in the corner.
  return {
    x: Math.round(window.innerWidth / 2 - ORB_SIZE / 2),
    y: Math.round(window.innerHeight * 0.6 - ORB_SIZE / 2),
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

function orbScaleForState(
  visualState: OrbVisualState,
  isDragging: boolean
): number | number[] {
  if (isDragging) return 1.06;
  if (visualState === "listening") return [1, 1.045, 1];
  if (visualState === "speaking") return [1, 1.035, 1];
  if (visualState === "thinking") return [1, 1.02, 1];
  return 1;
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

  const isIdle = visualState === "idle";
  const breatheClass = isIdle && !isDragging ? "orb-breathe" : "";

  return (
    <motion.div
      className="fixed z-50 touch-none select-none"
      style={{ left: pos.x, top: pos.y, width: ORB_SIZE, height: ORB_SIZE }}
      animate={{ scale: orbScaleForState(visualState, isDragging) }}
      transition={
        isDragging
          ? { type: "spring", stiffness: 420, damping: 26 }
          : visualState === "listening"
            ? { duration: 2.4, repeat: Infinity, ease: "easeInOut" }
            : visualState === "speaking"
              ? { duration: 1.8, repeat: Infinity, ease: "easeInOut" }
              : visualState === "thinking"
                ? { duration: 3.6, repeat: Infinity, ease: "easeInOut" }
                : { type: "spring", stiffness: 280, damping: 28 }
      }
    >
      <span
        className="cora-orb-halo"
        data-state={visualState}
        aria-hidden
      />

      {visualState === "listening" && (
        <>
          {[0, 0.45, 0.9].map((delay) => (
            <motion.span
              key={delay}
              className="cora-orb-ripple"
              animate={{ scale: [1, 1.55], opacity: [0.42, 0] }}
              transition={{
                duration: 2.4,
                repeat: Infinity,
                ease: "easeOut",
                delay,
              }}
            />
          ))}
        </>
      )}

      {visualState === "speaking" && (
        <motion.span
          className="cora-orb-ripple"
          animate={{ scale: [1, 1.35], opacity: [0.32, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
        />
      )}

      <button
        type="button"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        disabled={disabled}
        className={`cora-orb-body relative flex h-full w-full items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--cora-lavender)]/35 disabled:opacity-50 ${breatheClass}`}
        aria-label={visualState === "listening" ? "Cora is listening" : "Tap Cora"}
      >
        <span className="cora-orb-shimmer" aria-hidden />
        {visualState !== "done" && (
          <span className="cora-orb-aurora" aria-hidden />
        )}
        {visualState !== "done" && (
          <>
            <span
              className="cora-orb-particle"
              aria-hidden
              style={{
                width: 2.5,
                height: 2.5,
                left: "34%",
                top: "40%",
                animation: "orb-mote-a 6s ease-in-out infinite",
              }}
            />
            <span
              className="cora-orb-particle"
              aria-hidden
              style={{
                width: 2,
                height: 2,
                left: "62%",
                top: "56%",
                animation: "orb-mote-b 7.5s ease-in-out infinite",
              }}
            />
            <span
              className="cora-orb-particle"
              aria-hidden
              style={{
                width: 1.5,
                height: 1.5,
                left: "52%",
                top: "32%",
                animation: "orb-mote-c 5.5s ease-in-out infinite",
              }}
            />
          </>
        )}
        <span className="cora-orb-highlight" aria-hidden />

        {visualState !== "done" && (
          <span
            className="cora-orb-core"
            aria-hidden
            style={{
              opacity: visualState === "idle" ? 1 : visualState === "thinking" ? 0.5 : 0.35,
            }}
          />
        )}

        {visualState === "thinking" && (
          <span className="cora-orb-think-aura" aria-hidden />
        )}

        {visualState === "speaking" && (
          <span className="cora-orb-speak-aura" aria-hidden />
        )}

        <AnimatePresence mode="wait">
          {visualState === "done" ? (
            <motion.svg
              key="check"
              initial={{ scale: 0, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0, opacity: 0 }}
              className="relative z-10 h-5 w-5 text-white/95 drop-shadow-sm"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
            >
              <path d="M5 13l4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
            </motion.svg>
          ) : visualState === "thinking" ? (
            <motion.div
              key="think"
              className="relative z-10 flex gap-[3px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              {[0, 1, 2].map((i) => (
                <motion.span
                  key={i}
                  className="h-1 w-1 rounded-full bg-white/90"
                  style={{ boxShadow: "0 0 4px rgba(184,180,232,0.5)" }}
                  animate={{ opacity: [0.35, 0.95, 0.35], y: [0, -2, 0] }}
                  transition={{
                    duration: 1.4,
                    repeat: Infinity,
                    delay: i * 0.22,
                    ease: "easeInOut",
                  }}
                />
              ))}
            </motion.div>
          ) : visualState === "listening" || visualState === "speaking" ? (
            <motion.div
              key="wave"
              className="relative z-10"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
            >
              <Waveform
                active
                bars={5}
                size="sm"
                variant={visualState === "speaking" ? "speak" : "listen"}
              />
            </motion.div>
          ) : (
            <motion.span
              key="idle-nucleus"
              className="relative z-10 block h-2.5 w-2.5 rounded-full"
              style={{
                background:
                  "radial-gradient(circle at 35% 30%, rgba(255,255,255,0.98), rgba(232,196,184,0.6))",
                boxShadow: "0 0 10px rgba(232,196,184,0.45)",
              }}
              animate={{ scale: [1, 1.12, 1], opacity: [0.75, 1, 0.75] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
            />
          )}
        </AnimatePresence>
      </button>
    </motion.div>
  );
}
