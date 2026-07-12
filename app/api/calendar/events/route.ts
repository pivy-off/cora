import { NextResponse } from "next/server";
import { createEvent, getUpcomingEvents } from "@/services/calendar";
import { isGoogleConfigured } from "@/services/google/oauth";
import { getAuthenticatedClient } from "@/services/google/oauth";

export async function GET() {
  try {
    const events = await getUpcomingEvents(10);
    return NextResponse.json({ events });
  } catch (e) {
    console.error("[api/calendar/events]", e);
    return NextResponse.json({ events: [] });
  }
}

export async function POST(request: Request) {
  try {
    if (!isGoogleConfigured()) {
      return NextResponse.json(
        { error: "Google is not configured on this server." },
        { status: 503 }
      );
    }

    const auth = await getAuthenticatedClient();
    if (!auth) {
      return NextResponse.json(
        { error: "Connect Google to create calendar events.", requiresAuth: true },
        { status: 401 }
      );
    }

    const body = await request.json();
    const {
      title,
      start,
      end,
      timeZone,
      attendeeEmail,
      location,
      notes,
    } = body as {
      title?: string;
      start?: string;
      end?: string;
      timeZone?: string;
      attendeeEmail?: string;
      location?: string;
      notes?: string;
    };

    if (!title?.trim() || !start || !end) {
      return NextResponse.json(
        { error: "Title, start, and end are required." },
        { status: 400 }
      );
    }

    const attendees = attendeeEmail?.trim() ? [attendeeEmail.trim()] : undefined;

    const result = await createEvent({
      title: title.trim(),
      start,
      end,
      timeZone: timeZone ?? "UTC",
      attendees,
      location: location?.trim() || undefined,
      description: notes?.trim() || undefined,
    });

    if (!result) {
      return NextResponse.json(
        { error: "Could not create the calendar event." },
        { status: 500 }
      );
    }

    return NextResponse.json({ eventId: result.id });
  } catch (e) {
    console.error("[api/calendar/events] POST", e);
    return NextResponse.json(
      { error: "Failed to create calendar event." },
      { status: 500 }
    );
  }
}
