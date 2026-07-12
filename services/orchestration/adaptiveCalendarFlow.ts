/**
 * Multi-step calendar creation workflow with confirmation gate.
 */
import type { Contact } from "@/lib/types";
import type {
  CalendarActionCardData,
  CalendarClarifyKind,
  PendingCalendarIntent,
  WorkflowResult,
} from "@/lib/types";
import {
  addMinutesToIso,
  getUserTimezone,
  parseDurationMinutes,
  parseTimePhrase,
  resolveDatePhrase,
  toLocalIso,
} from "@/lib/calendarDateResolution";
import {
  parseCalendarClarificationAnswer,
  parseCalendarUtterance,
  type ExtractedCalendarFields,
} from "@/lib/calendarParsing";
import { resolveRecipientContact } from "@/lib/contactResolution";

export type CalendarWorkflowInput = {
  transcript: string;
  pendingCalendar?: PendingCalendarIntent | null;
  gmailContacts?: Contact[];
  gmailConnected?: boolean;
  timezone?: string;
  referenceDate?: Date;
};

function freshCalendarIntent(
  partial: Partial<PendingCalendarIntent>,
  originalRequest: string,
  timezone: string
): PendingCalendarIntent {
  return {
    type: "calendar_create",
    status: "awaiting_title",
    timezone,
    originalRequest,
    ...partial,
  };
}

function mergeFieldsIntoIntent(
  intent: PendingCalendarIntent,
  fields: Partial<ExtractedCalendarFields>
): PendingCalendarIntent {
  const next = { ...intent };

  if (fields.title) next.title = fields.title;
  if (fields.attendeeName) next.attendeeName = fields.attendeeName;
  if (fields.attendeeEmail) next.attendeeEmail = fields.attendeeEmail;
  if (fields.location) next.location = fields.location;
  if (fields.notes) next.notes = fields.notes;
  if (fields.start) next.start = fields.start;
  if (fields.end) next.end = fields.end;

  if (fields.durationMinutes != null && next.start && !next.end) {
    next.end = addMinutesToIso(next.start, fields.durationMinutes);
  }

  if (fields.datePhrase && next.start && !fields.start) {
    const parts = resolveDatePhrase(
      fields.datePhrase,
      new Date()
    );
    if (parts) {
      const d = new Date(next.start);
      next.start = toLocalIso(
        parts.year,
        parts.month,
        parts.day,
        d.getHours(),
        d.getMinutes()
      );
      if (next.end) {
        const duration =
          (new Date(next.end).getTime() - d.getTime()) / 60000;
        if (duration > 0) {
          next.end = addMinutesToIso(next.start, duration);
        }
      }
    }
  }

  return next;
}

function resolveAttendeeEmail(
  intent: PendingCalendarIntent,
  contacts: Contact[],
  gmailConnected: boolean
): PendingCalendarIntent {
  if (intent.attendeeEmail || !intent.attendeeName) return intent;
  const resolved = resolveRecipientContact(intent.attendeeName, {
    gmailConnected,
    gmailContacts: contacts,
  });
  if (resolved.status === "found" && resolved.contact.email) {
    return { ...intent, attendeeEmail: resolved.contact.email };
  }
  return intent;
}

/** Find the first missing required field — one clarification at a time. */
export function getNextCalendarClarification(intent: PendingCalendarIntent): {
  kind: CalendarClarifyKind;
  question: string;
  status: PendingCalendarIntent["status"];
} | null {
  if (!intent.title?.trim()) {
    return {
      kind: "title",
      question: "What should I call this event?",
      status: "awaiting_title",
    };
  }

  if (!intent.start) {
    const hasDateHint = /\b(today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i.test(
      intent.originalRequest
    );
    if (hasDateHint) {
      return {
        kind: "time",
        question: "What time should it start?",
        status: "awaiting_time",
      };
    }
    return {
      kind: "date",
      question: "What day should I schedule it?",
      status: "awaiting_date",
    };
  }

  if (!intent.end) {
    return {
      kind: "duration",
      question: "How long should it be?",
      status: "awaiting_duration",
    };
  }

  return null;
}

export function buildCalendarActionCard(
  intent: PendingCalendarIntent
): CalendarActionCardData {
  if (!intent.title || !intent.start || !intent.end) {
    throw new Error("Calendar intent incomplete — cannot build confirmation card");
  }
  return {
    title: intent.title,
    start: intent.start,
    end: intent.end,
    timezone: intent.timezone,
    attendeeName: intent.attendeeName,
    attendeeEmail: intent.attendeeEmail,
    location: intent.location,
    notes: intent.notes,
  };
}

function calendarClarifyResult(
  intent: PendingCalendarIntent,
  kind: CalendarClarifyKind,
  question: string
): WorkflowResult {
  return {
    type: "calendar_clarify",
    question,
    intent: { ...intent, status: mapKindToStatus(kind) },
    clarifyKind: kind,
  };
}

function mapKindToStatus(
  kind: CalendarClarifyKind
): PendingCalendarIntent["status"] {
  const map: Record<CalendarClarifyKind, PendingCalendarIntent["status"]> = {
    title: "awaiting_title",
    date: "awaiting_date",
    time: "awaiting_time",
    duration: "awaiting_duration",
    attendee: "awaiting_attendee",
  };
  return map[kind];
}

function confirmationResult(
  intent: PendingCalendarIntent
): WorkflowResult {
  const card = buildCalendarActionCard(intent);
  return {
    type: "calendar_action_card",
    card,
    intent: { ...intent, status: "awaiting_confirmation" },
  };
}

/** Advance workflow after merging new fields — never creates events. */
export function advanceCalendarWorkflow(
  intent: PendingCalendarIntent,
  contacts: Contact[] = [],
  gmailConnected = false
): WorkflowResult {
  const resolved = resolveAttendeeEmail(intent, contacts, gmailConnected);
  const missing = getNextCalendarClarification(resolved);

  if (missing) {
    return calendarClarifyResult(resolved, missing.kind, missing.question);
  }

  return confirmationResult(resolved);
}

export function runAdaptiveCalendarWorkflow(
  input: CalendarWorkflowInput
): WorkflowResult {
  const timezone = input.timezone ?? getUserTimezone();
  const referenceDate = input.referenceDate ?? new Date();

  if (input.pendingCalendar) {
    return advanceCalendarWorkflow(input.pendingCalendar, input.gmailContacts);
  }

  const fields = parseCalendarUtterance(
    input.transcript,
    referenceDate
  );

  if (fields.needsExactTime) {
    const intent = freshCalendarIntent(
      {
        title: fields.title,
        attendeeName: fields.attendeeName,
        attendeeEmail: fields.attendeeEmail,
        location: fields.location,
        status: "awaiting_time",
      },
      input.transcript,
      timezone
    );
    return calendarClarifyResult(
      intent,
      "time",
      "I need an exact time — what time should it start?"
    );
  }

  let intent = freshCalendarIntent(
    {
      title: fields.title,
      start: fields.start,
      end: fields.end,
      attendeeName: fields.attendeeName,
      attendeeEmail: fields.attendeeEmail,
      location: fields.location,
      notes: fields.notes,
    },
    input.transcript,
    timezone
  );

  intent = mergeFieldsIntoIntent(intent, fields);
  return advanceCalendarWorkflow(
    intent,
    input.gmailContacts,
    input.gmailConnected
  );
}

export function continueCalendarClarification(
  answer: string,
  intent: PendingCalendarIntent,
  clarifyKind: CalendarClarifyKind,
  contacts: Contact[] = [],
  referenceDate: Date = new Date(),
  gmailConnected = false
): WorkflowResult {
  const lower = answer.toLowerCase().trim();
  if (/\b(cancel|never mind|stop)\b/.test(lower)) {
    return { type: "speak", message: "Okay — cancelled." };
  }

  const parsed = parseCalendarClarificationAnswer(
    clarifyKind,
    answer,
    { datePhrase: intent.originalRequest, start: intent.start },
    referenceDate
  );

  if (clarifyKind === "time" && parsed.needsExactTime) {
    return calendarClarifyResult(
      intent,
      "time",
      "I need an exact time — for example, 3 PM or 2:30."
    );
  }

  let merged = mergeFieldsIntoIntent(intent, parsed);

  if (clarifyKind === "duration") {
    const mins =
      parsed.durationMinutes ??
      parseDurationMinutes(`for ${answer}`) ??
      (() => {
        const n = parseInt(answer, 10);
        return !Number.isNaN(n) && n > 0 ? n : null;
      })();
    if (mins != null && merged.start) {
      merged = { ...merged, end: addMinutesToIso(merged.start, mins) };
    }
  }

  if (clarifyKind === "date" && parsed.datePhrase && !merged.start) {
    const parts = resolveDatePhrase(parsed.datePhrase, referenceDate);
    if (parts) {
      const time = parseTimePhrase(intent.originalRequest);
      if (time && time !== "ambiguous") {
        merged = {
          ...merged,
          start: toLocalIso(
            parts.year,
            parts.month,
            parts.day,
            time.hour,
            time.minute
          ),
        };
      }
    }
  }

  if (clarifyKind === "time" && parsed.start) {
    merged = { ...merged, start: parsed.start };
    if (merged.end && merged.start) {
      const prevDuration =
        intent.start && intent.end
          ? (new Date(intent.end).getTime() - new Date(intent.start).getTime()) /
            60000
          : null;
      if (prevDuration && prevDuration > 0) {
        merged = { ...merged, end: addMinutesToIso(parsed.start, prevDuration) };
      }
    }
  }

  merged = { ...merged };
  return advanceCalendarWorkflow(merged, contacts, gmailConnected);
}
