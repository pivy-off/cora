/**
 * Relative date and time resolution in the user's local timezone.
 * Pure functions — pass `referenceDate` in tests for determinism.
 */

export type ResolvedDateTime = {
  start: string;
  end?: string;
  /** True when a phrase like "afternoon" needs an exact time */
  needsExactTime?: boolean;
  ambiguousReason?: string;
};

const WEEKDAYS = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
] as const;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** Build an ISO string in local time (no Z suffix) for Google Calendar dateTime fields. */
export function toLocalIso(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number
): string {
  return `${year}-${pad(month + 1)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00`;
}

export function getUserTimezone(): string {
  if (typeof Intl !== "undefined" && Intl.DateTimeFormat) {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  }
  return "UTC";
}

/** Parse "in two hours", "in 30 minutes" relative to reference. */
export function parseRelativeOffset(
  text: string,
  referenceDate: Date
): Date | null {
  const lower = text.toLowerCase();
  const inHours = lower.match(/\bin\s+(\d+|one|two|three|four|five|six)\s+hours?\b/);
  if (inHours) {
    const wordMap: Record<string, number> = {
      one: 1,
      two: 2,
      three: 3,
      four: 4,
      five: 5,
      six: 6,
    };
    const n = wordMap[inHours[1]] ?? parseInt(inHours[1], 10);
    if (!Number.isNaN(n)) {
      return new Date(referenceDate.getTime() + n * 60 * 60 * 1000);
    }
  }

  const inMinutes = lower.match(/\bin\s+(\d+)\s+minutes?\b/);
  if (inMinutes) {
    const n = parseInt(inMinutes[1], 10);
    if (!Number.isNaN(n)) {
      return new Date(referenceDate.getTime() + n * 60 * 1000);
    }
  }

  return null;
}

/** True when time phrase is too vague for event creation. */
export function isAmbiguousTimePhrase(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    /\b(morning|afternoon|evening|night|noon|midday)\b/.test(lower) &&
    !/\b\d{1,2}(:\d{2})?\s*(am|pm|a\.m\.|p\.m\.)\b/i.test(lower) &&
    !/\bat\s+\d{1,2}\b/.test(lower)
  );
}

/** Resolve a calendar date phrase to year/month/day components. */
export function resolveDatePhrase(
  phrase: string,
  referenceDate: Date
): { year: number; month: number; day: number } | null {
  const lower = phrase.toLowerCase().trim();
  const ref = new Date(referenceDate);
  ref.setHours(0, 0, 0, 0);

  if (/\btoday\b/.test(lower)) {
    return { year: ref.getFullYear(), month: ref.getMonth(), day: ref.getDate() };
  }

  if (/\btomorrow\b/.test(lower)) {
    const d = new Date(ref);
    d.setDate(d.getDate() + 1);
    return { year: d.getFullYear(), month: d.getMonth(), day: d.getDate() };
  }

  const nextDay = lower.match(/\bnext\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/);
  if (nextDay) {
    const target = WEEKDAYS.indexOf(nextDay[1] as (typeof WEEKDAYS)[number]);
    if (target >= 0) {
      const d = new Date(ref);
      const current = d.getDay();
      let daysAhead = target - current;
      if (daysAhead <= 0) daysAhead += 7;
      d.setDate(d.getDate() + daysAhead);
      return { year: d.getFullYear(), month: d.getMonth(), day: d.getDate() };
    }
  }

  const weekday = lower.match(
    /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/
  );
  if (weekday) {
    const target = WEEKDAYS.indexOf(weekday[1] as (typeof WEEKDAYS)[number]);
    if (target >= 0) {
      const d = new Date(ref);
      const current = d.getDay();
      let daysAhead = target - current;
      if (daysAhead <= 0) daysAhead += 7;
      d.setDate(d.getDate() + daysAhead);
      return { year: d.getFullYear(), month: d.getMonth(), day: d.getDate() };
    }
  }

  return null;
}

/**
 * Parse a time phrase into hour/minute. Returns null if ambiguous (e.g. "afternoon").
 * Heuristic: bare hours 1–6 → PM; 7–11 → AM; 12 → noon.
 */
export function parseTimePhrase(
  text: string
): { hour: number; minute: number } | null | "ambiguous" {
  const lower = text.toLowerCase();

  if (isAmbiguousTimePhrase(lower)) return "ambiguous";

  const explicit = lower.match(
    /\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.)\b/i
  );
  if (explicit) {
    let hour = parseInt(explicit[1], 10);
    const minute = explicit[2] ? parseInt(explicit[2], 10) : 0;
    const meridiem = explicit[3].toLowerCase().replace(/\./g, "");
    if (meridiem.startsWith("p") && hour < 12) hour += 12;
    if (meridiem.startsWith("a") && hour === 12) hour = 0;
    return { hour, minute };
  }

  const atTime = lower.match(/\bat\s+(\d{1,2})(?::(\d{2}))?\b/);
  if (atTime) {
    let hour = parseInt(atTime[1], 10);
    const minute = atTime[2] ? parseInt(atTime[2], 10) : 0;
    if (hour >= 1 && hour <= 6) hour += 12;
    else if (hour === 12) hour = 12;
    return { hour, minute };
  }

  return null;
}

/** Parse duration in minutes from phrases like "for 30 minutes", "for 1 hour". */
export function parseDurationMinutes(text: string): number | null {
  const lower = text.toLowerCase();

  const hours = lower.match(/\bfor\s+(?:an?\s+)?(\d+|one|two)\s+hours?\b/);
  if (hours) {
    const map: Record<string, number> = { one: 1, two: 2 };
    const n = map[hours[1]] ?? parseInt(hours[1], 10);
    return Number.isNaN(n) ? null : n * 60;
  }

  const minutes = lower.match(/\bfor\s+(\d+)\s+minutes?\b/);
  if (minutes) {
    const n = parseInt(minutes[1], 10);
    return Number.isNaN(n) ? null : n;
  }

  const halfHour = /\bfor\s+half\s+an?\s+hour\b/.test(lower);
  if (halfHour) return 30;

  return null;
}

export function addMinutesToIso(iso: string, minutes: number): string {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() + minutes);
  const y = d.getFullYear();
  const m = d.getMonth();
  const day = d.getDate();
  const h = d.getHours();
  const min = d.getMinutes();
  return toLocalIso(y, m, day, h, min);
}

export function formatDisplayDate(iso: string, timezone: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: timezone,
  });
}

export function formatDisplayTime(iso: string, timezone: string): string {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: timezone,
  });
}
