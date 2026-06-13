"use client";

import { motion, AnimatePresence } from "framer-motion";
import { loadMockDrafts } from "@/lib/mockDrafts";
import type { MockDraft } from "@/lib/types";
import { useEffect, useState } from "react";

type DraftHistoryProps = {
  open: boolean;
  onClose: () => void;
  refreshKey?: number;
};

export function DraftHistory({ open, onClose, refreshKey = 0 }: DraftHistoryProps) {
  const [drafts, setDrafts] = useState<MockDraft[]>([]);

  useEffect(() => {
    if (open) setDrafts(loadMockDrafts());
  }, [open, refreshKey]);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.button
            type="button"
            className="fixed inset-0 z-40 bg-black/10 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            aria-label="Close saved items"
          />
          <motion.aside
            className="glass-panel fixed bottom-0 left-0 right-0 z-50 max-h-[70dvh] overflow-hidden rounded-t-[28px] sm:left-6 sm:right-auto sm:bottom-6 sm:max-h-[480px] sm:w-[380px] sm:rounded-[28px]"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 28, stiffness: 320 }}
          >
            <div className="flex items-center justify-between border-b border-white/50 px-5 py-4">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--cora-blue)]">
                  Saved drafts
                </p>
                <p className="text-sm text-[var(--cora-text-muted)]">
                  Act · email workflows on this device
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full px-3 py-1 text-sm text-[var(--cora-text-muted)] hover:text-[var(--cora-text)]"
              >
                Done
              </button>
            </div>

            <div className="overflow-y-auto px-4 py-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {drafts.length === 0 ? (
                <p className="py-8 text-center text-sm leading-relaxed text-[var(--cora-text-muted)]">
                  Nothing saved yet. When you draft a message through Act mode,
                  it&apos;ll show up here for review.
                </p>
              ) : (
                <ul className="space-y-2">
                  {drafts.map((d) => (
                    <li
                      key={d.id}
                      className="glass-pill rounded-2xl px-4 py-3"
                    >
                      <p className="font-medium text-[var(--cora-text)]">
                        {d.recipientName}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[var(--cora-text-muted)]">
                        {d.subject}
                      </p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="text-[10px] text-[var(--cora-text-muted)]">
                          {new Date(d.createdAt).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </span>
                        {d.gmailDraftId ? (
                          <a
                            href="https://mail.google.com/mail/u/0/#drafts"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] font-medium text-[var(--cora-blue)]"
                          >
                            Open Gmail
                          </a>
                        ) : (
                          <span className="text-[10px] text-[var(--cora-text-muted)]">
                            Local draft
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
