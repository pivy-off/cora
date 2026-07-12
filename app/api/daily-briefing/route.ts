import { NextResponse } from "next/server";
import type { DailyBriefingData } from "@/lib/types";
import { getUpcomingEvents } from "@/services/calendar";
import { summarizeCalendarForBriefing } from "@/lib/briefingCalendar";

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function formatEventTime(iso: string): string | undefined {
  if (!iso.includes("T")) return undefined;
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function isToday(iso: string): boolean {
  const d = new Date(iso);
  const now = new Date();
  return d.toDateString() === now.toDateString();
}

const MOCK_EVENTS = [
  { title: "UG Org Chem Prep", time: "8:00 AM" },
  { title: "Vanderbilt research" },
  { title: "Fitness", time: "5:30 PM" },
];

const MOCK_PRIORITIES = [
  "Vanderbilt research",
  "Cora development",
  "One DSA problem",
];

const MOCK_DEADLINES = [{ title: "Lab report", due: "Friday" }];

async function buildBriefing(userName: string): Promise<DailyBriefingData> {
  const calendarEvents = await getUpcomingEvents(20);
  const todayEvents = calendarEvents
    .filter((e) => isToday(e.start))
    .map((e) => ({
      title: e.title,
      time: formatEventTime(e.start),
    }));

  const hasCalendarToday = todayEvents.length > 0;
  const hasLiveCalendar = calendarEvents.length > 0;
  const calendarSummary = hasLiveCalendar
    ? summarizeCalendarForBriefing(calendarEvents)
    : undefined;

  const priorities: string[] = [];
  if (calendarSummary?.nextEvent) {
    priorities.push(
      `Next up: ${calendarSummary.nextEvent.title} at ${calendarSummary.nextEvent.time}`
    );
  }
  if (calendarSummary && calendarSummary.remainingEvents > 0) {
    priorities.push(
      `${calendarSummary.remainingEvents} event${calendarSummary.remainingEvents === 1 ? "" : "s"} left today`
    );
  }
  for (const window of calendarSummary?.openWindows ?? []) {
    priorities.push(`Open: ${window}`);
  }
  for (const conflict of calendarSummary?.conflicts ?? []) {
    priorities.push(`Conflict: ${conflict}`);
  }

  return {
    greeting: `${getTimeGreeting()} ${userName}.`,
    events: hasCalendarToday ? todayEvents : MOCK_EVENTS,
    priorities:
      priorities.length > 0 ? priorities : MOCK_PRIORITIES,
    deadlines: MOCK_DEADLINES,
    source: hasLiveCalendar ? "calendar" : "mock",
    calendarSummary,
  };
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const userName = searchParams.get("userName")?.trim() || "Pierre";
    const briefing = await buildBriefing(userName);
    return NextResponse.json(briefing);
  } catch (e) {
    console.error("[api/daily-briefing]", e);
    return NextResponse.json(
      { error: "Failed to load daily briefing" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const userName =
      (body as { userName?: string }).userName?.trim() || "Pierre";
    const briefing = await buildBriefing(userName);
    return NextResponse.json(briefing);
  } catch (e) {
    console.error("[api/daily-briefing]", e);
    return NextResponse.json(
      { error: "Failed to load daily briefing" },
      { status: 500 }
    );
  }
}
