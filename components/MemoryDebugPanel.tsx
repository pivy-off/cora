"use client";

import { useEffect, useState } from "react";
import {
  clearMemories,
  disableMemory,
  enableMemory,
  formatDebugPanelText,
  getMemoryDebugSnapshot,
  getDefaultUserId,
  listMemories,
  seedTravelDemoMemories,
} from "@/lib/memory";

type MemoryDebugPanelProps = {
  open: boolean;
  onClose: () => void;
};

export function MemoryDebugPanel({ open, onClose }: MemoryDebugPanelProps) {
  const [text, setText] = useState("");
  const userId = getDefaultUserId();

  useEffect(() => {
    if (!open) return;
    const refresh = () => {
      const snapshot = getMemoryDebugSnapshot();
      const stored = listMemories(userId);
      setText(
        `${formatDebugPanelText(snapshot)}\n\n--- Stored (${stored.length}) ---\n${stored
          .map((m) => `[${m.category}] ${m.content}`)
          .join("\n") || "(empty)"}`
      );
    };
    refresh();
    const id = setInterval(refresh, 1500);
    return () => clearInterval(id);
  }, [open, userId]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-x-4 top-20 z-50 mx-auto max-h-[70vh] max-w-lg overflow-hidden rounded-2xl border border-white/50 bg-white/95 shadow-xl backdrop-blur-md"
      role="dialog"
      aria-label="Memory debug"
    >
      <div className="flex items-center justify-between border-b border-black/5 px-4 py-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--cora-text-muted)]">
          Memory debug (dev)
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className="text-[11px] text-[var(--cora-text-muted)]"
            onClick={() => seedTravelDemoMemories(userId)}
          >
            Seed
          </button>
          <button
            type="button"
            className="text-[11px] text-[var(--cora-blue)]"
            onClick={() => {
              void navigator.clipboard.writeText(text);
            }}
          >
            Copy
          </button>
          <button
            type="button"
            className="text-[11px] text-[var(--cora-text-muted)]"
            onClick={() => disableMemory(userId)}
          >
            Disable
          </button>
          <button
            type="button"
            className="text-[11px] text-[var(--cora-text-muted)]"
            onClick={() => enableMemory(userId)}
          >
            Enable
          </button>
          <button
            type="button"
            className="text-[11px] text-red-600"
            onClick={() => clearMemories(userId)}
          >
            Clear
          </button>
          <button type="button" className="text-[11px]" onClick={onClose}>
            ✕
          </button>
        </div>
      </div>
      <pre className="max-h-[calc(70vh-3rem)] overflow-auto p-4 text-[11px] leading-relaxed text-[var(--cora-text)]">
        {text}
      </pre>
    </div>
  );
}
