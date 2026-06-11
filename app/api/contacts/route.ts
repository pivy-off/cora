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

  if (auth.connected) {
    let contacts = await getGmailContacts(25);
    if (q) {
      contacts = contacts.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q)
      );
    }
    return NextResponse.json({
      contacts,
      gmailConnected: true,
      source: "gmail",
    });
  }

  let contacts = [...MOCK_CONTACTS];
  if (q) {
    contacts = contacts.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q)
    );
  }

  return NextResponse.json({
    contacts,
    gmailConnected: false,
    source: "mock",
  });
}
