import type { DailyBriefingCalendarSummary } from "@/lib/types";
import type { CalendarEvent } from "@/services/calendar";

function parseEventStart(iso: string): Date | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

function formatTime(d: Date): string {
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

function isSameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

/** Summarize today's calendar for the daily briefing. */
export function summarizeCalendarForBriefing(
  events: CalendarEvent[],
  referenceDate: Date = new Date()
): DailyBriefingCalendarSummary {
  const now = referenceDate;
  const todayEvents = events
    .map((e) => ({ ...e, startDate: parseEventStart(e.start), endDate: parseEventStart(e.end) }))
    .filter(
      (e) => e.startDate && isSameDay(e.startDate, now)
    )
    .sort((a, b) => (a.startDate!.getTime() - b.startDate!.getTime()));

  const upcoming = todayEvents.filter((e) => e.startDate! >= now);
  const next = upcoming[0] ?? todayEvents.find((e) => e.startDate! >= now);

  const conflicts: string[] = [];
  for (let i = 0; i < todayEvents.length - 1; i++) {
    const a = todayEvents[i];
    const b = todayEvents[i + 1];
    if (a.endDate && b.startDate && a.endDate > b.startDate) {
      conflicts.push(`${a.title} overlaps with ${b.title}`);
    }
  }

  const openWindows: string[] = [];
  const workStart = new Date(now);
  workStart.setHours(9, 0, 0, 0);
  const workEnd = new Date(now);
  workEnd.setHours(18, 0, 0, 0);

  let cursor = now > workStart ? now : workStart;
  for (const e of upcoming) {
    if (!e.startDate) continue;
    if (e.startDate > cursor) {
      const gapMins = (e.startDate.getTime() - cursor.getTime()) / 60000;
      if (gapMins >= 45) {
        openWindows.push(
          `${formatTime(cursor)} – ${formatTime(e.startDate)} (${Math.round(gapMins)} min free)`
        );
      }
    }
    if (e.endDate && e.endDate > cursor) {
      cursor = e.endDate;
    }
  }
  if (cursor < workEnd) {
    const gapMins = (workEnd.getTime() - cursor.getTime()) / 60000;
    if (gapMins >= 45) {
      openWindows.push(
        `${formatTime(cursor)} – ${formatTime(workEnd)} (${Math.round(gapMins)} min free)`
      );
    }
  }

  return {
    nextEvent: next?.startDate
      ? { title: next.title, time: formatTime(next.startDate) }
      : undefined,
    remainingEvents: upcoming.length,
    openWindows: openWindows.slice(0, 3),
    conflicts: conflicts.slice(0, 2),
  };
}
