import { NextResponse } from "next/server";
import { getUpcomingEvents } from "@/services/calendar";

export async function GET() {
  try {
    const events = await getUpcomingEvents(10);
    return NextResponse.json({ events });
  } catch (e) {
    console.error("[api/calendar/events]", e);
    return NextResponse.json({ events: [] });
  }
}
