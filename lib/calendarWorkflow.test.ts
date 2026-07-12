import { describe, expect, it } from "vitest";
import {
  parseDurationMinutes,
  parseTimePhrase,
  resolveDatePhrase,
  toLocalIso,
} from "./calendarDateResolution";
import { parseCalendarUtterance } from "./calendarParsing";
import {
  advanceCalendarWorkflow,
  continueCalendarClarification,
  runAdaptiveCalendarWorkflow,
} from "@/services/orchestration/adaptiveCalendarFlow";
import {
  isAwaitingCalendarClarification,
  isAwaitingCalendarConfirmation,
} from "./calendarContinuation";

const REF = new Date("2026-07-12T10:00:00");
const TZ = "America/Chicago";

describe("calendarDateResolution", () => {
  it("resolves tomorrow relative to reference date", () => {
    const parts = resolveDatePhrase("tomorrow", REF);
    expect(parts).toEqual({ year: 2026, month: 6, day: 13 });
  });

  it("resolves next Monday", () => {
    const parts = resolveDatePhrase("next monday", REF);
    expect(parts?.day).toBe(13);
    expect(parts?.month).toBe(6);
  });

  it("parses at 3 as afternoon hour", () => {
    const time = parseTimePhrase("tomorrow at 3");
    expect(time).toEqual({ hour: 15, minute: 0 });
  });

  it("flags afternoon as ambiguous", () => {
    expect(parseTimePhrase("friday afternoon")).toBe("ambiguous");
  });

  it("parses duration for 30 minutes", () => {
    expect(parseDurationMinutes("for 30 minutes")).toBe(30);
  });
});

describe("parseCalendarUtterance", () => {
  it("parses a complete scheduling utterance", () => {
    const fields = parseCalendarUtterance(
      "Schedule a meeting with Sarah tomorrow at 3 for 30 minutes",
      REF
    );
    expect(fields.title).toBe("Meeting with Sarah");
    expect(fields.attendeeName).toBe("Sarah");
    expect(fields.durationMinutes).toBe(30);
    expect(fields.start).toBe(toLocalIso(2026, 6, 13, 15, 0));
    expect(fields.end).toBeTruthy();
  });

  it("does not invent attendee email", () => {
    const fields = parseCalendarUtterance(
      "Schedule a meeting with Sarah tomorrow at 3 for 30 minutes",
      REF
    );
    expect(fields.attendeeEmail).toBeUndefined();
  });
});

describe("calendar workflow", () => {
  it("asks for missing time when only date is given", () => {
    const result = runAdaptiveCalendarWorkflow({
      transcript: "Schedule a meeting with Sarah tomorrow",
      timezone: TZ,
      referenceDate: REF,
      gmailConnected: true,
    });
    expect(result.type).toBe("calendar_clarify");
    if (result.type === "calendar_clarify") {
      expect(result.clarifyKind).toBe("time");
    }
  });

  it("asks for missing duration when start is known", () => {
    const result = runAdaptiveCalendarWorkflow({
      transcript: "Schedule a meeting with Sarah tomorrow at 3pm",
      timezone: TZ,
      referenceDate: REF,
      gmailConnected: true,
    });
    expect(result.type).toBe("calendar_clarify");
    if (result.type === "calendar_clarify") {
      expect(result.clarifyKind).toBe("duration");
    }
  });

  it("shows confirmation card for complete utterance without creating event", () => {
    const result = runAdaptiveCalendarWorkflow({
      transcript: "Schedule a meeting with Sarah tomorrow at 3 for 30 minutes",
      timezone: TZ,
      referenceDate: REF,
      gmailConnected: true,
    });
    expect(result.type).toBe("calendar_action_card");
    if (result.type === "calendar_action_card") {
      expect(result.card.title).toBe("Meeting with Sarah");
      expect(result.card.timezone).toBe(TZ);
      expect(result.intent.status).toBe("awaiting_confirmation");
    }
  });

  it("continues pending calendar workflow on clarification answer", () => {
    const started = runAdaptiveCalendarWorkflow({
      transcript: "Schedule a meeting with Sarah tomorrow at 3pm",
      timezone: TZ,
      referenceDate: REF,
      gmailConnected: true,
    });
    expect(started.type).toBe("calendar_clarify");
    if (started.type !== "calendar_clarify") return;

    const continued = continueCalendarClarification(
      "30 minutes",
      started.intent,
      "duration",
      [],
      REF,
      true
    );
    expect(continued.type).toBe("calendar_action_card");
  });

  it("cancels on user cancel phrase", () => {
    const started = runAdaptiveCalendarWorkflow({
      transcript: "Schedule a meeting tomorrow",
      timezone: TZ,
      referenceDate: REF,
      gmailConnected: true,
    });
    if (started.type !== "calendar_clarify") return;
    const cancelled = continueCalendarClarification(
      "cancel",
      started.intent,
      started.clarifyKind,
      [],
      REF,
      true
    );
    expect(cancelled.type).toBe("speak");
    if (cancelled.type === "speak") {
      expect(cancelled.message).toMatch(/cancel/i);
    }
  });

  it("requires confirmation — advanceCalendarWorkflow never returns execute type", () => {
    const intent = {
      type: "calendar_create" as const,
      status: "awaiting_confirmation" as const,
      title: "Meeting with Sarah",
      start: toLocalIso(2026, 6, 13, 15, 0),
      end: toLocalIso(2026, 6, 13, 15, 30),
      timezone: TZ,
      attendeeName: "Sarah",
      originalRequest: "Schedule a meeting with Sarah tomorrow at 3 for 30 minutes",
    };
    const result = advanceCalendarWorkflow(intent, [], true);
    expect(result.type).toBe("calendar_action_card");
  });
});

describe("calendarContinuation routing", () => {
  it("routes clarification when flow is clobbered", () => {
    expect(
      isAwaitingCalendarClarification({
        pendingCalendarIntent: {
          type: "calendar_create",
          status: "awaiting_time",
          timezone: TZ,
          originalRequest: "schedule meeting tomorrow",
        },
        calendarClarifyKind: "time",
        flow: "listening_for_command",
      })
    ).toBe(true);
  });

  it("routes confirmation when calendar card is present", () => {
    expect(
      isAwaitingCalendarConfirmation({
        pendingCalendarIntent: null,
        calendarClarifyKind: null,
        flow: "listening_for_command",
        calendarActionCard: {
          title: "Test",
          start: toLocalIso(2026, 6, 13, 15, 0),
          end: toLocalIso(2026, 6, 13, 15, 30),
          timezone: TZ,
        },
      })
    ).toBe(true);
  });
});
