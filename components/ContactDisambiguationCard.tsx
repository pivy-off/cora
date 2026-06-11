"use client";

import { motion } from "framer-motion";
import type { Contact } from "@/lib/types";
import { contactSourceLabel } from "@/lib/contactResolution";

type ContactDisambiguationCardProps = {
  question: string;
  candidates: Contact[];
  onSelect: (contact: Contact) => void;
  onCancel: () => void;
};

export function ContactDisambiguationCard({
  question,
  candidates,
  onSelect,
  onCancel,
}: ContactDisambiguationCardProps) {
  return (
    <motion.div
      className="fixed bottom-28 left-1/2 z-40 w-[min(400px,calc(100vw-1.5rem))] -translate-x-1/2 pb-[env(safe-area-inset-bottom)]"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 16 }}
      role="dialog"
      aria-labelledby="disambiguate-title"
    >
      <div className="glass-card overflow-hidden rounded-[var(--cora-radius)] p-6">
        <p id="disambiguate-title" className="text-sm leading-relaxed text-[var(--cora-text)]">
          {question}
        </p>
        <ul className="mt-4 space-y-2">
          {candidates.map((contact) => (
            <li key={`${contact.id}-${contact.email}`}>
              <button
                type="button"
                onClick={() => onSelect(contact)}
                className="glass-sheet w-full rounded-2xl px-4 py-3 text-left transition hover:bg-white/60"
              >
                <span className="block text-[15px] font-medium text-[var(--cora-text)]">
                  {contact.name}
                </span>
                <span className="mt-0.5 block text-[13px] text-[var(--cora-text-muted)]">
                  {contact.email}
                </span>
                <span className="mt-1 inline-block text-[10px] font-semibold uppercase tracking-wide text-[var(--cora-blue)]">
                  {contactSourceLabel(contact.source)}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={onCancel}
          className="mt-4 w-full py-2 text-sm text-[var(--cora-text-muted)]"
        >
          Cancel
        </button>
      </div>
    </motion.div>
  );
}
