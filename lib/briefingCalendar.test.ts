import { describe, expect, it } from "vitest";
import { summarizeCalendarForBriefing } from "./briefingCalendar";
import type { CalendarEvent } from "@/services/calendar";

describe("summarizeCalendarForBriefing", () => {
  const ref = new Date("2026-07-12T10:00:00");

  it("summarizes next event and remaining count", () => {
    const events: CalendarEvent[] = [
      {
        id: "1",
        title: "Standup",
        start: "2026-07-12T09:00:00",
        end: "2026-07-12T09:30:00",
      },
      {
        id: "2",
        title: "Research",
        start: "2026-07-12T14:00:00",
        end: "2026-07-12T15:00:00",
      },
    ];
    const summary = summarizeCalendarForBriefing(events, ref);
    expect(summary.nextEvent?.title).toBe("Research");
    expect(summary.remainingEvents).toBe(1);
  });

  it("detects overlapping events as conflicts", () => {
    const events: CalendarEvent[] = [
      {
        id: "1",
        title: "A",
        start: "2026-07-12T11:00:00",
        end: "2026-07-12T12:30:00",
      },
      {
        id: "2",
        title: "B",
        start: "2026-07-12T12:00:00",
        end: "2026-07-12T13:00:00",
      },
    ];
    const summary = summarizeCalendarForBriefing(events, ref);
    expect(summary.conflicts.length).toBeGreaterThan(0);
  });
});
