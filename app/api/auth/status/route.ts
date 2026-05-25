import { NextResponse } from "next/server";
import { getGmailAuthStatus } from "@/services/gmail";

export async function GET() {
  const status = await getGmailAuthStatus();
  return NextResponse.json(status);
}
