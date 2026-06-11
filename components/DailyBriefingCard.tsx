"use client";

import { motion } from "framer-motion";
import type { DailyBriefingData } from "@/lib/types";

type DailyBriefingCardProps = {
  briefing: DailyBriefingData;
  onDismiss: () => void;
};

export function DailyBriefingCard({ briefing, onDismiss }: DailyBriefingCardProps) {
  return (
    <motion.div
      className="fixed bottom-6 left-1/2 z-40 w-[min(440px,calc(100vw-1.5rem))] -translate-x-1/2 pb-[env(safe-area-inset-bottom)]"
      initial={{ opacity: 0, y: 28, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.98 }}
      transition={{ type: "spring", damping: 28, stiffness: 340 }}
      role="dialog"
      aria-labelledby="briefing-card-title"
    >
      <div className="glass-panel overflow-hidden rounded-[28px]">
        <div className="border-b border-white/50 px-6 py-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--cora-blue)]">
            Daily briefing
          </p>
          <p
            id="briefing-card-title"
            className="mt-1 text-lg font-semibold tracking-tight text-[var(--cora-text)]"
          >
            {briefing.greeting}
          </p>
          <p className="mt-1 text-sm text-[var(--cora-text-muted)]">Today you have:</p>
        </div>

        <div className="space-y-5 px-6 py-5">
          <ul className="space-y-2.5">
            {briefing.events.map((event, i) => (
              <li key={`${event.title}-${i}`} className="flex items-start gap-3">
                <span
                  className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{ background: "var(--cora-cyan)" }}
                />
                <span className="text-[15px] leading-snug text-[var(--cora-text)]">
                  {event.time ? (
                    <>
                      <span className="font-medium">{event.title}</span>
                      <span className="text-[var(--cora-text-muted)]"> at {event.time}</span>
                    </>
                  ) : (
                    event.title
                  )}
                </span>
              </li>
            ))}
          </ul>

          {briefing.priorities.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--cora-text-muted)]">
                Your top priorities
              </p>
              <ol className="mt-2.5 space-y-2">
                {briefing.priorities.map((priority, i) => (
                  <li
                    key={priority}
                    className="flex items-baseline gap-2.5 text-[15px] text-[var(--cora-text)]"
                  >
                    <span className="text-xs font-semibold tabular-nums text-[var(--cora-blue)]">
                      {i + 1}.
                    </span>
                    {priority}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {briefing.deadlines && briefing.deadlines.length > 0 && (
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--cora-text-muted)]">
                Upcoming deadlines
              </p>
              <ul className="mt-2.5 space-y-2">
                {briefing.deadlines.map((deadline) => (
                  <li
                    key={deadline.title}
                    className="flex items-center justify-between gap-3 text-sm text-[var(--cora-text)]"
                  >
                    <span>{deadline.title}</span>
                    {deadline.due && (
                      <span className="glass-pill shrink-0 rounded-full px-2.5 py-0.5 text-xs text-[var(--cora-text-muted)]">
                        {deadline.due}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="flex gap-2 border-t border-white/50 bg-white/25 px-4 py-4">
          <button
            type="button"
            onClick={onDismiss}
            className="glass-button-primary flex-1 rounded-full py-3 text-sm font-semibold"
          >
            Got it
          </button>
        </div>

        {briefing.source === "mock" && (
          <p className="border-t border-white/40 px-6 pb-4 text-center text-[11px] text-[var(--cora-text-muted)]">
            Demo schedule · connect Google Calendar for live events
          </p>
        )}
      </div>
    </motion.div>
  );
}
