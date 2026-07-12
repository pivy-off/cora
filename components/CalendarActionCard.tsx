"use client";

import { motion } from "framer-motion";
import { useState } from "react";
import {
  formatDisplayDate,
  formatDisplayTime,
} from "@/lib/calendarDateResolution";
import type { CalendarActionCardData } from "@/lib/types";

type CalendarActionCardProps = {
  card: CalendarActionCardData;
  gmailConnected: boolean;
  loading?: boolean;
  onCreateEvent: (edited: CalendarActionCardData) => void;
  onCancel: () => void;
};

export function CalendarActionCard({
  card,
  gmailConnected,
  loading = false,
  onCreateEvent,
  onCancel,
}: CalendarActionCardProps) {
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(card.title);
  const [editLocation, setEditLocation] = useState(card.location ?? "");
  const [editNotes, setEditNotes] = useState(card.notes ?? "");

  const dateStr = formatDisplayDate(card.start, card.timezone);
  const startStr = formatDisplayTime(card.start, card.timezone);
  const endStr = formatDisplayTime(card.end, card.timezone);

  const primaryLabel = loading
    ? "Creating…"
    : gmailConnected
      ? "Create Event"
      : "Connect Google";

  return (
    <motion.div
      className="fixed bottom-6 left-1/2 z-40 w-[min(440px,calc(100vw-1.5rem))] -translate-x-1/2 pb-[env(safe-area-inset-bottom)]"
      initial={{ opacity: 0, y: 28, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.98 }}
      transition={{ type: "spring", damping: 28, stiffness: 340 }}
      role="dialog"
      aria-labelledby="calendar-card-title"
    >
      <div className="glass-card overflow-hidden rounded-[var(--cora-radius)]">
        <div className="relative px-7 pt-7 pb-5">
          <div className="flex items-center justify-between">
            <p className="cora-label">Calendar event</p>
            <span className="rounded-full bg-[var(--cora-blue)]/12 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--cora-blue)]">
              Google Calendar
            </span>
          </div>
          <p
            id="calendar-card-title"
            className="mt-2 text-[20px] font-semibold leading-tight tracking-[-0.03em] text-[var(--cora-text)]"
          >
            {editing ? editTitle : card.title}
          </p>
        </div>
        <div className="mx-5 h-px bg-gradient-to-r from-transparent via-white/70 to-transparent" />

        <div className="space-y-4 px-7 py-5">
          <div>
            <p className="cora-section-label">When</p>
            <p className="mt-1 font-medium text-[var(--cora-text)]">{dateStr}</p>
            <p className="text-sm text-[var(--cora-text-muted)]">
              {startStr} – {endStr}
            </p>
            <p className="mt-1 text-xs text-[var(--cora-text-muted)]">
              {card.timezone}
            </p>
          </div>

          {(card.attendeeName || card.attendeeEmail) && (
            <div>
              <p className="cora-section-label">Attendees</p>
              {card.attendeeName && (
                <p className="mt-1 font-medium text-[var(--cora-text)]">
                  {card.attendeeName}
                </p>
              )}
              {card.attendeeEmail && (
                <p className="text-sm text-[var(--cora-text-muted)]">
                  {card.attendeeEmail}
                </p>
              )}
              {card.attendeeName && !card.attendeeEmail && (
                <p className="mt-1 text-[11px] text-[var(--cora-text-muted)]">
                  No email on file — event will be on your calendar only.
                </p>
              )}
            </div>
          )}

          {editing ? (
            <div className="space-y-3">
              <label className="block cora-section-label">
                Title
                <input
                  className="mt-1 w-full rounded-xl border border-white/60 bg-white/40 px-3 py-2 text-sm focus:border-[var(--cora-cyan)] focus:outline-none"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                />
              </label>
              <label className="block cora-section-label">
                Location
                <input
                  className="mt-1 w-full rounded-xl border border-white/60 bg-white/40 px-3 py-2 text-sm focus:border-[var(--cora-cyan)] focus:outline-none"
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                  placeholder="Optional"
                />
              </label>
              <label className="block cora-section-label">
                Notes
                <textarea
                  className="mt-1 min-h-[80px] w-full resize-y rounded-xl border border-white/60 bg-white/40 px-3 py-2 text-sm leading-relaxed focus:border-[var(--cora-cyan)] focus:outline-none"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  placeholder="Optional"
                />
              </label>
            </div>
          ) : (
            <>
              {card.location && (
                <div>
                  <p className="cora-section-label">Location</p>
                  <p className="mt-0.5 text-sm">{card.location}</p>
                </div>
              )}
              {card.notes && (
                <div>
                  <p className="cora-section-label">Notes</p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed">
                    {card.notes}
                  </p>
                </div>
              )}
            </>
          )}

          {!gmailConnected && (
            <p className="rounded-2xl border border-amber-200/60 bg-amber-50/50 px-3.5 py-2.5 text-[13px] leading-snug text-amber-900/85">
              Connect Google to add this to your calendar.
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2 border-t border-white/50 bg-white/25 px-4 py-4 sm:flex-row">
          <button
            type="button"
            disabled={loading || !gmailConnected}
            onClick={() =>
              onCreateEvent({
                ...card,
                title: editing ? editTitle : card.title,
                location: editing ? editLocation || undefined : card.location,
                notes: editing ? editNotes || undefined : card.notes,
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
                  setEditTitle(card.title);
                  setEditLocation(card.location ?? "");
                  setEditNotes(card.notes ?? "");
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
        </div>
      </div>
    </motion.div>
  );
}
