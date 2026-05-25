import { NextResponse } from "next/server";
import { clearGoogleSession } from "@/services/google/session";

export async function POST() {
  await clearGoogleSession();
  return NextResponse.json({ success: true });
}
