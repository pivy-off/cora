/**
 * Extract calendar event fields from natural language utterances.
 */
import { extractEmailFromText } from "@/lib/clarifyParsing";
import {
  parseDurationMinutes,
  parseRelativeOffset,
  parseTimePhrase,
  resolveDatePhrase,
  toLocalIso,
} from "@/lib/calendarDateResolution";

export type ExtractedCalendarFields = {
  title?: string;
  datePhrase?: string;
  timePhrase?: string;
  durationMinutes?: number;
  attendeeName?: string;
  attendeeEmail?: string;
  location?: string;
  notes?: string;
  start?: string;
  end?: string;
  needsExactTime?: boolean;
};

const SCHEDULE_VERBS =
  /\b(schedule|book|add|put|create|set up|set)\b.*\b(meeting|event|appointment|call|calendar)\b|\b(meeting|event|appointment)\b.*\b(with|for)\b/i;

const DATE_WORD =
  "today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday";

const WITH_NAME = new RegExp(
  `\\bwith\\s+([a-z]+)(?:\\s+(?!${DATE_WORD}|at|for|on)([a-z]+))?`,
  "i"
);

const TITLE_QUOTED = /(?:called|titled|named)\s+["']([^"']+)["']/i;

const LOCATION_AT = /\b(?:at|in)\s+([A-Z][a-z][\w\s]{2,40}?)(?:\s+(?:tomorrow|today|at|for|with|on)\b|$)/i;

function capitalizeName(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

function extractAttendeeName(text: string): string | undefined {
  const withMatch = text.match(WITH_NAME);
  if (withMatch) {
    const name = [withMatch[1], withMatch[2]].filter(Boolean).join(" ");
    return capitalizeName(name.trim());
  }

  const invite = text.match(/\binvite\s+([a-z]+(?:\s+[a-z]+)?)/i);
  if (invite) return capitalizeName(invite[1].trim());

  return undefined;
}

function extractTitle(text: string, attendeeName?: string): string | undefined {
  const quoted = text.match(TITLE_QUOTED);
  if (quoted) return quoted[1].trim();

  if (attendeeName) {
    return `Meeting with ${attendeeName}`;
  }

  const about = text.match(/\babout\s+(.+?)(?:\s+(?:tomorrow|today|at|for|on|next)\b|$)/i);
  if (about) {
    const topic = about[1].trim();
    if (topic.length > 2 && topic.length < 80) return topic;
  }

  return undefined;
}

function extractDatePhrase(text: string): string | undefined {
  const lower = text.toLowerCase();
  if (/\btoday\b/.test(lower)) return "today";
  if (/\btomorrow\b/.test(lower)) return "tomorrow";
  const nextDay = lower.match(
    /\bnext\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/
  );
  if (nextDay) return `next ${nextDay[1]}`;
  const weekday = lower.match(
    /\bon\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/
  );
  if (weekday) return weekday[1];
  return undefined;
}

/** True when the utterance looks like a calendar scheduling request. */
export function isCalendarSchedulingUtterance(text: string): boolean {
  return SCHEDULE_VERBS.test(text);
}

/**
 * Parse a scheduling utterance into structured calendar fields.
 * Never invents email, date, time, duration, or location.
 */
export function parseCalendarUtterance(
  text: string,
  referenceDate: Date = new Date()
): ExtractedCalendarFields {
  const trimmed = text.trim();
  const attendeeEmail = extractEmailFromText(trimmed) ?? undefined;
  const attendeeName = extractAttendeeName(trimmed);
  const title = extractTitle(trimmed, attendeeName);
  const datePhrase = extractDatePhrase(trimmed);
  const durationMinutes = parseDurationMinutes(trimmed) ?? undefined;
  const locationMatch = trimmed.match(LOCATION_AT);
  const location = locationMatch ? locationMatch[1].trim() : undefined;

  const relativeStart = parseRelativeOffset(trimmed, referenceDate);
  if (relativeStart) {
    const y = relativeStart.getFullYear();
    const m = relativeStart.getMonth();
    const d = relativeStart.getDate();
    const h = relativeStart.getHours();
    const min = relativeStart.getMinutes();
    const start = toLocalIso(y, m, d, h, min);
    const end =
      durationMinutes != null
        ? addMinutes(start, durationMinutes)
        : undefined;
    return {
      title,
      attendeeName,
      attendeeEmail,
      location,
      start,
      end,
      durationMinutes,
    };
  }

  const timeResult = parseTimePhrase(trimmed);
  const needsExactTime = timeResult === "ambiguous";
  const dateParts = datePhrase
    ? resolveDatePhrase(datePhrase, referenceDate)
    : null;

  let start: string | undefined;
  let end: string | undefined;

  if (dateParts && timeResult && timeResult !== "ambiguous") {
    start = toLocalIso(
      dateParts.year,
      dateParts.month,
      dateParts.day,
      timeResult.hour,
      timeResult.minute
    );
    if (durationMinutes != null) {
      end = addMinutes(start, durationMinutes);
    }
  }

  return {
    title,
    datePhrase,
    timePhrase: needsExactTime ? "ambiguous" : dateParts ? trimmed : undefined,
    durationMinutes,
    attendeeName,
    attendeeEmail,
    location,
    start,
    end,
    needsExactTime,
  };
}

function addMinutes(iso: string, minutes: number): string {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() + minutes);
  return toLocalIso(
    d.getFullYear(),
    d.getMonth(),
    d.getDate(),
    d.getHours(),
    d.getMinutes()
  );
}

/** Parse a clarification answer for a specific missing field. */
export function parseCalendarClarificationAnswer(
  kind: string,
  answer: string,
  existing: { datePhrase?: string; start?: string },
  referenceDate: Date = new Date()
): Partial<ExtractedCalendarFields> {
  const trimmed = answer.trim();

  switch (kind) {
    case "title":
      return { title: trimmed };
    case "date": {
      const phrase = extractDatePhrase(trimmed) ?? trimmed;
      const parts = resolveDatePhrase(phrase, referenceDate);
      if (!parts) return { datePhrase: phrase };
      if (existing.start) {
        const d = new Date(existing.start);
        return {
          datePhrase: phrase,
          start: toLocalIso(parts.year, parts.month, parts.day, d.getHours(), d.getMinutes()),
        };
      }
      return { datePhrase: phrase };
    }
    case "time": {
      const time = parseTimePhrase(trimmed);
      if (time === "ambiguous") return { needsExactTime: true };
      if (!time) return {};
      const dateParts = existing.datePhrase
        ? resolveDatePhrase(existing.datePhrase, referenceDate)
        : existing.start
          ? {
              year: new Date(existing.start).getFullYear(),
              month: new Date(existing.start).getMonth(),
              day: new Date(existing.start).getDate(),
            }
          : resolveDatePhrase("today", referenceDate);
      if (!dateParts) return {};
      return {
        start: toLocalIso(
          dateParts.year,
          dateParts.month,
          dateParts.day,
          time.hour,
          time.minute
        ),
      };
    }
    case "duration": {
      const mins = parseDurationMinutes(`for ${trimmed}`) ?? parseDurationMinutes(trimmed);
      if (mins == null) {
        const num = parseInt(trimmed, 10);
        if (!Number.isNaN(num) && num > 0 && num <= 480) {
          return { durationMinutes: num };
        }
        return {};
      }
      return { durationMinutes: mins };
    }
    case "attendee": {
      const email = extractEmailFromText(trimmed);
      if (email) return { attendeeEmail: email, attendeeName: trimmed.replace(email, "").trim() || undefined };
      return { attendeeName: trimmed };
    }
    default:
      return {};
  }
}
