"use client";

import { motion } from "framer-motion";
import { useState } from "react";
import type { ContactSource, TrustLevel } from "@/lib/types";
import { contactSourceLabel } from "@/lib/contactResolution";
import { trustLabel } from "@/lib/trust";

type ActionCardProps = {
  recipientName: string;
  recipientEmail: string;
  subject: string;
  body: string;
  tone: string;
  contactSource: ContactSource;
  isDemoContact: boolean;
  trustLevel?: TrustLevel;
  toneInferred?: boolean;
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
  contactSource,
  isDemoContact,
  trustLevel,
  toneInferred,
  gmailConnected,
  loading = false,
  onCreateDraft,
  onCancel,
}: ActionCardProps) {
  const [editing, setEditing] = useState(false);
  const [editSubject, setEditSubject] = useState(subject);
  const [editBody, setEditBody] = useState(body);

  const canCreateGmailDraft = gmailConnected && !isDemoContact;
  const primaryLabel = loading
    ? "Saving…"
    : canCreateGmailDraft
      ? "Create Gmail Draft"
      : "Save Demo Draft";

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
      <div className="glass-card overflow-hidden rounded-[var(--cora-radius)]">
        <div className="relative px-7 pt-7 pb-5">
          <div className="flex items-center justify-between">
            <p className="cora-label">Ready to review</p>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                canCreateGmailDraft
                  ? "bg-[var(--cora-blue)]/12 text-[var(--cora-blue)]"
                  : "bg-amber-100/70 text-amber-800/90"
              }`}
            >
              {canCreateGmailDraft ? "Gmail" : "Demo mode"}
            </span>
          </div>
          <p
            id="action-card-title"
            className="mt-2 text-[20px] font-semibold leading-tight tracking-[-0.03em] text-[var(--cora-text)]"
          >
            Email to {recipientName}
          </p>
        </div>
        <div className="mx-5 h-px bg-gradient-to-r from-transparent via-white/70 to-transparent" />

        <div className="space-y-4 px-7 py-5">
          <div>
            <p className="cora-section-label">Recipient</p>
            <p className="mt-1 font-medium text-[var(--cora-text)]">{recipientName}</p>
            <p className="text-sm text-[var(--cora-text-muted)]">{recipientEmail}</p>
            <p className="cora-section-label mt-2">Source</p>
            <span className="glass-pill mt-1 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--cora-blue)]">
              {contactSourceLabel(contactSource)}
            </span>
            {trustLevel && trustLevel !== "low" && (
              <span className="glass-pill ml-2 mt-1 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700/80">
                {trustLabel(trustLevel)}
              </span>
            )}
          </div>

          {gmailConnected && !canCreateGmailDraft && (
            <p className="rounded-2xl border border-amber-200/60 bg-amber-50/50 px-3.5 py-2.5 text-[13px] leading-snug text-amber-900/85">
              {isDemoContact
                ? "This is a demo contact. Add a real email address to create a Gmail draft."
                : "This recipient is not eligible for a Gmail draft."}
            </p>
          )}

          <div>
            <p className="cora-section-label">Tone</p>
            <span className="mt-1 inline-block rounded-full bg-white/50 px-2.5 py-0.5 text-xs font-medium capitalize">
              {tone}
            </span>
            {toneInferred && (
              <p className="mt-1 text-[11px] text-[var(--cora-text-muted)]">
                Inferred from your preferences — edit before sending
              </p>
            )}
          </div>

          {editing ? (
            <div className="space-y-3">
              <label className="block cora-section-label">
                Subject
                <input
                  className="mt-1 w-full rounded-xl border border-white/60 bg-white/40 px-3 py-2 text-sm focus:border-[var(--cora-cyan)] focus:outline-none"
                  value={editSubject}
                  onChange={(e) => setEditSubject(e.target.value)}
                />
              </label>
              <label className="block cora-section-label">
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
                <p className="cora-section-label">Subject</p>
                <p className="mt-0.5 text-sm font-medium">{subject}</p>
              </div>
              <div>
                <p className="cora-section-label">Email preview</p>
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
            className="glass-button-primary flex-1 rounded-full py-3 text-[15px] font-semibold disabled:cursor-not-allowed disabled:opacity-45"
          >
            {primaryLabel}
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
            <p className="text-center text-[11px] text-[var(--cora-text-muted)]">
              Connect Gmail to create real drafts in your account.
            </p>
          )}
        </div>
      </div>
    </motion.div>
  );
}
