"use client";

import { motion } from "framer-motion";
import type { DailyBriefingData } from "@/lib/types";

type DailyBriefingCardProps = {
  briefing: DailyBriefingData;
  onDismiss: () => void;
};

function formatTodayDate(): string {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

export function DailyBriefingCard({ briefing, onDismiss }: DailyBriefingCardProps) {
  return (
    <motion.div
      className="fixed bottom-6 left-1/2 z-40 w-[min(420px,calc(100vw-1.5rem))] -translate-x-1/2 pb-[env(safe-area-inset-bottom)]"
      initial={{ opacity: 0, y: 32, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 24, scale: 0.98 }}
      transition={{ type: "spring", damping: 32, stiffness: 380 }}
      role="dialog"
      aria-labelledby="briefing-card-title"
    >
      <div className="glass-card overflow-hidden rounded-[var(--cora-radius)]">
        {/* Greeting hero */}
        <div className="relative px-7 pt-7 pb-6">
          <p className="cora-label">Today</p>
          <p className="mt-2 text-[13px] font-medium text-[var(--cora-text-muted)]">
            {formatTodayDate()}
          </p>
          <h2
            id="briefing-card-title"
            className="mt-3 text-[22px] font-semibold leading-tight tracking-[-0.03em] text-[var(--cora-text)]"
          >
            {briefing.greeting}
          </h2>
        </div>

        <div className="mx-5 h-px bg-gradient-to-r from-transparent via-white/70 to-transparent" />

        {/* Schedule */}
        <section className="px-7 py-6">
          <h3 className="cora-section-label">Schedule</h3>
          <ul className="mt-4 space-y-0">
            {briefing.events.map((event, i) => (
              <li
                key={`${event.title}-${i}`}
                className="flex gap-4 border-b border-white/35 py-3.5 last:border-0 last:pb-0 first:pt-0"
              >
                <div className="w-14 shrink-0 pt-0.5 text-right">
                  {event.time ? (
                    <span className="text-[13px] font-medium tabular-nums text-[var(--cora-text-secondary)]">
                      {event.time}
                    </span>
                  ) : (
                    <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--cora-text-muted)]">
                      All day
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-medium leading-snug tracking-[-0.01em] text-[var(--cora-text)]">
                    {event.title}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {briefing.priorities.length > 0 && (
          <>
            <div className="mx-5 h-px bg-gradient-to-r from-transparent via-white/70 to-transparent" />
            <section className="px-7 py-6">
              <h3 className="cora-section-label">Priorities</h3>
              <ol className="mt-4 space-y-2.5">
                {briefing.priorities.map((priority, i) => (
                  <li
                    key={priority}
                    className="flex items-center gap-3 rounded-2xl bg-white/30 px-3.5 py-2.5"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/55 text-[11px] font-semibold tabular-nums text-[var(--cora-blue)]">
                      {i + 1}
                    </span>
                    <span className="text-[15px] leading-snug text-[var(--cora-text)]">
                      {priority}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          </>
        )}

        {briefing.deadlines && briefing.deadlines.length > 0 && (
          <>
            <div className="mx-5 h-px bg-gradient-to-r from-transparent via-white/70 to-transparent" />
            <section className="px-7 py-6">
              <h3 className="cora-section-label">Deadlines</h3>
              <ul className="mt-4 space-y-2">
                {briefing.deadlines.map((deadline) => (
                  <li
                    key={deadline.title}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-white/25 px-3.5 py-2.5"
                  >
                    <span className="text-[14px] text-[var(--cora-text)]">
                      {deadline.title}
                    </span>
                    {deadline.due && (
                      <span className="glass-pill shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-medium text-[var(--cora-text-muted)]">
                        {deadline.due}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}

        <div className="border-t border-white/40 bg-white/20 px-5 py-4">
          <button
            type="button"
            onClick={onDismiss}
            className="glass-button-primary w-full rounded-full py-3 text-[15px] font-semibold tracking-[-0.01em]"
          >
            Got it
          </button>
        </div>

        {briefing.source === "mock" && (
          <p className="px-7 pb-4 text-center text-[11px] leading-relaxed text-[var(--cora-text-muted)]">
            Connect Google Calendar for live events
          </p>
        )}
      </div>
    </motion.div>
  );
}
