"use client";

import { motion } from "framer-motion";
import { useState } from "react";

type ActionCardProps = {
  recipientName: string;
  recipientEmail: string;
  subject: string;
  body: string;
  tone: string;
  gmailConnected: boolean;
  loading?: boolean;
  onCreateDraft: (edited: { subject: string; body: string }) => void;
  onCancel: () => void;
};

export function ActionCard({
  recipientName,
  recipientEmail,
  subject,
  body,
  tone,
  gmailConnected,
  loading = false,
  onCreateDraft,
  onCancel,
}: ActionCardProps) {
  const [editing, setEditing] = useState(false);
  const [editSubject, setEditSubject] = useState(subject);
  const [editBody, setEditBody] = useState(body);

  return (
    <motion.div
      className="fixed bottom-6 left-1/2 z-40 w-[min(440px,calc(100vw-1.5rem))] -translate-x-1/2 pb-[env(safe-area-inset-bottom)]"
      initial={{ opacity: 0, y: 28, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.98 }}
      transition={{ type: "spring", damping: 28, stiffness: 340 }}
      role="dialog"
      aria-labelledby="action-card-title"
    >
      <div className="glass-panel overflow-hidden rounded-[28px]">
        <div className="border-b border-white/50 px-6 py-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--cora-blue)]">
            Cora is ready
          </p>
          <p id="action-card-title" className="mt-1 text-lg font-semibold text-[var(--cora-text)]">
            Draft email to {recipientName}
          </p>
        </div>

        <div className="space-y-4 px-6 py-4">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--cora-text-muted)]">
              Recipient
            </p>
            <p className="mt-0.5 font-medium text-[var(--cora-text)]">{recipientName}</p>
            <p className="text-sm text-[var(--cora-text-muted)]">{recipientEmail}</p>
          </div>

          <div>
            <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--cora-text-muted)]">
              Tone
            </p>
            <span className="mt-1 inline-block rounded-full bg-white/50 px-2.5 py-0.5 text-xs font-medium capitalize">
              {tone}
            </span>
          </div>

          {editing ? (
            <div className="space-y-3">
              <label className="block text-[10px] font-semibold uppercase text-[var(--cora-text-muted)]">
                Subject
                <input
                  className="mt-1 w-full rounded-xl border border-white/60 bg-white/40 px-3 py-2 text-sm focus:border-[var(--cora-cyan)] focus:outline-none"
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                />
              </label>
              <label className="block text-[10px] font-semibold uppercase text-[var(--cora-text-muted)]">
                Email preview
                <textarea
                  className="mt-1 min-h-[140px] w-full resize-y rounded-xl border border-white/60 bg-white/40 px-3 py-2 text-sm leading-relaxed focus:border-[var(--cora-cyan)] focus:outline-none"
                  value={editBody}
                  onChange={(e) => setEditBody(e.target.value)}
                />
              </label>
            </div>
          ) : (
            <>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--cora-text-muted)]">
                  Subject
                </p>
                <p className="mt-0.5 text-sm font-medium">{subject}</p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-[var(--cora-text-muted)]">
                  Email preview
                </p>
                <p className="mt-1 max-h-[28vh] overflow-y-auto whitespace-pre-wrap text-sm leading-relaxed text-[var(--cora-text)]">
                  {body}
                </p>
              </div>
            </>
          )}
        </div>

        <div className="flex flex-col gap-2 border-t border-white/50 bg-white/25 px-4 py-4 sm:flex-row">
          <button
            type="button"
            disabled={loading}
            onClick={() =>
              onCreateDraft({
                subject: editing ? editSubject : subject,
                body: editing ? editBody : body,
              })
            }
            className="glass-button-primary flex-1 rounded-2xl py-3 text-sm font-semibold disabled:opacity-50"
          >
            {loading
              ? "Saving…"
              : gmailConnected
                ? "Create Gmail Draft"
                : "Save Demo Draft"}
          </button>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                if (editing) setEditing(false);
                else {
                  setEditSubject(subject);
                  setEditBody(body);
                  setEditing(true);
                }
              }}
              className="glass-button-secondary flex-1 rounded-2xl px-4 py-3 text-sm font-medium sm:flex-none"
            >
              {editing ? "Preview" : "Edit"}
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={onCancel}
              className="flex-1 rounded-2xl px-4 py-3 text-sm text-[var(--cora-text-muted)] sm:flex-none"
            >
              Cancel
            </button>
          </div>
          {!gmailConnected && (
            <p className="border-t border-white/50 px-4 pb-4 text-center text-[11px] text-[var(--cora-text-muted)]">
              Connect Gmail to create real drafts in your account.
            </p>
          )}
        </div>
      </div>
    </motion.div>
  );
}
