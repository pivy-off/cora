import { NextResponse } from "next/server";
import { MOCK_CONTACTS } from "@/lib/contacts";
import {
  getRecentContacts as getGmailContacts,
  getGmailAuthStatus,
} from "@/services/gmail";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q")?.trim().toLowerCase() ?? "";

  const auth = await getGmailAuthStatus();
  const gmailContacts = auth.connected ? await getGmailContacts(25) : [];

  const merged = new Map<string, (typeof MOCK_CONTACTS)[0]>();
  for (const c of MOCK_CONTACTS) merged.set(c.email.toLowerCase(), c);
  for (const c of gmailContacts) merged.set(c.email.toLowerCase(), c);

  let contacts = Array.from(merged.values());

  if (q) {
    contacts = contacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
    );
  }

  return NextResponse.json({
    contacts,
    gmailConnected: auth.connected,
    source: auth.connected ? "mock+gmail" : "mock",
  });
}
