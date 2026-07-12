import { google } from "googleapis";
import {
  getAuthenticatedClient,
  isGoogleConfigured,
} from "@/services/google/oauth";

export type CalendarEvent = {
  id: string;
  title: string;
  start: string;
  end: string;
  attendees?: string[];
};

export type CreateEventInput = {
  title: string;
  start: string;
  end: string;
  timeZone?: string;
  attendees?: string[];
  description?: string;
  location?: string;
};

/** Get upcoming calendar events (next 7 days) */
export async function getUpcomingEvents(
  maxResults = 10
): Promise<CalendarEvent[]> {
  if (!isGoogleConfigured()) return [];

  const auth = await getAuthenticatedClient();
  if (!auth) return [];

  const calendar = google.calendar({ version: "v3", auth });
  const now = new Date();
  const weekLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  try {
    const res = await calendar.events.list({
      calendarId: "primary",
      timeMin: now.toISOString(),
      timeMax: weekLater.toISOString(),
      maxResults,
      singleEvents: true,
      orderBy: "startTime",
    });

    return (res.data.items ?? []).map((e) => ({
      id: e.id ?? "",
      title: e.summary ?? "Untitled",
      start: e.start?.dateTime ?? e.start?.date ?? "",
      end: e.end?.dateTime ?? e.end?.date ?? "",
      attendees: e.attendees?.map((a) => a.email ?? "").filter(Boolean),
    }));
  } catch (e) {
    console.error("[calendar] getUpcomingEvents failed:", e);
    return [];
  }
}

/** Create a basic calendar event */
export async function createEvent(
  input: CreateEventInput
): Promise<{ id: string } | null> {
  if (!isGoogleConfigured()) return null;

  const auth = await getAuthenticatedClient();
  if (!auth) return null;

  const calendar = google.calendar({ version: "v3", auth });

  try {
    const res = await calendar.events.insert({
      calendarId: "primary",
      requestBody: {
        summary: input.title,
        description: input.description,
        location: input.location,
        start: {
          dateTime: input.start,
          timeZone: input.timeZone ?? "UTC",
        },
        end: {
          dateTime: input.end,
          timeZone: input.timeZone ?? "UTC",
        },
        attendees: input.attendees?.map((email) => ({ email })),
      },
    });

    return res.data.id ? { id: res.data.id } : null;
  } catch (e) {
    console.error("[calendar] createEvent failed:", e);
    return null;
  }
}

/**
 * Foundation for availability checking.
 * TODO: scheduling agent, timezone handling, natural language date parsing (chrono-node)
 */
export async function checkAvailability(
  _start: string,
  _end: string
): Promise<boolean> {
  // TODO: freebusy.query against primary calendar
  return true;
}

// TODO: Multi-agent scheduling workflow — Calendar Agent coordinates with Email Agent
