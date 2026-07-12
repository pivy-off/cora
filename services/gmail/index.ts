import { google } from "googleapis";
import type { Contact, GmailMessageSummary } from "@/lib/types";
import {
  getAuthenticatedClient,
  isGoogleConfigured,
} from "@/services/google/oauth";

export type CreateDraftInput = {
  to: string;
  subject: string;
  body: string;
};

export type CreateDraftResult = {
  success: boolean;
  draftId?: string;
  source: "gmail" | "mock";
  message: string;
  requiresAuth?: boolean;
};

export type GmailAuthStatus = {
  configured: boolean;
  connected: boolean;
  email?: string;
  message?: string;
};

function buildRawMessage(to: string, subject: string, body: string): string {
  const message = [
    `To: ${to}`,
    `Subject: ${subject}`,
    "Content-Type: text/plain; charset=utf-8",
    "",
    body,
  ].join("\r\n");

  return Buffer.from(message)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export async function createDraft(
  input: CreateDraftInput
): Promise<CreateDraftResult> {
  if (!isGoogleConfigured()) {
    return {
      success: true,
      source: "mock",
      message: "Demo draft saved locally",
    };
  }

  const auth = await getAuthenticatedClient();
  if (!auth) {
    return {
      success: true,
      source: "mock",
      requiresAuth: true,
      message: "Gmail session expired. Reconnect to save drafts to Gmail.",
    };
  }

  const gmail = google.gmail({ version: "v1", auth });
  const raw = buildRawMessage(input.to, input.subject, input.body);

  const res = await gmail.users.drafts.create({
    userId: "me",
    requestBody: { message: { raw } },
  });

  return {
    success: true,
    draftId: res.data.id ?? undefined,
    source: "gmail",
    message: "Draft ready in Gmail",
  };
}

function decodeBase64Url(data: string): string {
  const normalized = data.replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(normalized, "base64").toString("utf-8");
}

type GmailPayloadPart = {
  mimeType?: string | null;
  body?: { data?: string | null };
  parts?: GmailPayloadPart[];
};

function extractBodyFromPayload(payload: GmailPayloadPart | null | undefined): string {
  if (!payload) return "";

  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }

  const parts = payload.parts ?? [];
  const plain = parts.find((p) => p.mimeType === "text/plain");
  if (plain?.body?.data) {
    return decodeBase64Url(plain.body.data);
  }

  const html = parts.find((p) => p.mimeType === "text/html");
  if (html?.body?.data) {
    return decodeBase64Url(html.body.data)
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  for (const part of parts) {
    const nested = extractBodyFromPayload(part);
    if (nested) return nested;
  }

  return "";
}

function parseFromHeader(value: string): { from: string; fromName: string } {
  const match = value.match(/^(?:"?([^"]*)"?\s)?<?([^>@\s]+@[^>\s]+)>?$/);
  if (!match) {
    return { from: value.trim(), fromName: value.trim() };
  }
  const email = match[2].trim().toLowerCase();
  const name = (match[1] || email.split("@")[0]).trim();
  return { from: email, fromName: name || email };
}

function getHeader(
  headers: Array<{ name?: string | null; value?: string | null }>,
  name: string
): string {
  return headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? "";
}

function toMessageSummary(detail: {
  id?: string | null;
  threadId?: string | null;
  snippet?: string | null;
  internalDate?: string | null;
  payload?: GmailPayloadPart & {
    headers?: Array<{ name?: string | null; value?: string | null }>;
  };
}): GmailMessageSummary | null {
  if (!detail.id) return null;

  const headers = detail.payload?.headers ?? [];
  const fromHeader = getHeader(headers, "From");
  const { from, fromName } = parseFromHeader(fromHeader);
  const subject = getHeader(headers, "Subject");
  const body = extractBodyFromPayload(detail.payload);
  const snippet = detail.snippet?.trim() || body.slice(0, 240);

  return {
    id: detail.id,
    threadId: detail.threadId ?? undefined,
    from,
    fromName,
    subject,
    snippet,
    body: body || snippet,
    date: detail.internalDate
      ? new Date(Number(detail.internalDate)).toISOString()
      : new Date().toISOString(),
  };
}

export async function getLatestInboxEmail(): Promise<GmailMessageSummary | null> {
  const emails = await searchInboxEmails("", 1);
  return emails[0] ?? null;
}

export async function searchInboxEmails(
  query: string,
  limit = 3
): Promise<GmailMessageSummary[]> {
  if (!isGoogleConfigured()) return [];

  const auth = await getAuthenticatedClient();
  if (!auth) return [];

  const gmail = google.gmail({ version: "v1", auth });

  try {
    const list = await gmail.users.messages.list({
      userId: "me",
      maxResults: Math.min(limit, 10),
      q: query.trim() || "in:inbox",
    });

    const messages = list.data.messages ?? [];
    const results: GmailMessageSummary[] = [];

    for (const msg of messages) {
      if (!msg.id || results.length >= limit) break;

      const detail = await gmail.users.messages.get({
        userId: "me",
        id: msg.id,
        format: "full",
      });

      const summary = toMessageSummary(detail.data);
      if (summary) results.push(summary);
    }

    return results;
  } catch (e) {
    console.error("[gmail] searchInboxEmails:", e);
    return [];
  }
}

export async function getEmailsFromSender(
  senderHint: string,
  limit = 3
): Promise<GmailMessageSummary[]> {
  const q = `in:inbox from:${senderHint.replace(/"/g, "")}`;
  return searchInboxEmails(q, limit);
}

export function getDemoInboxEmail(senderHint?: string | null): GmailMessageSummary {
  const fromName = senderHint?.trim() || "MLT";
  const from =
    fromName.toLowerCase() === "mlt"
      ? "careers@mlt.org"
      : fromName.toLowerCase() === "egencia"
        ? "noreply@egencia.com"
        : `${fromName.toLowerCase().replace(/\s+/g, ".")}@example.com`;

  return {
    id: "demo_inbox_1",
    threadId: "demo_thread_1",
    from,
    fromName,
    subject:
      fromName.toLowerCase() === "egencia"
        ? "Your flight itinerary update"
        : "Next steps for your application",
    snippet:
      fromName.toLowerCase() === "egencia"
        ? "Your booking reference changed. Review the updated itinerary before your trip."
        : "Thanks for applying. We'd like to schedule a brief call to discuss next steps and timing.",
    body:
      fromName.toLowerCase() === "egencia"
        ? "Hi,\n\nYour flight booking has been updated. Please review the new itinerary and confirm your seat selection.\n\nBooking ref: EG-48291\n\nEgencia Travel"
        : "Hi Pierre,\n\nThank you for applying to the MLT Career Prep program. We'd like to schedule a brief call to discuss next steps and timing for your application.\n\nPlease reply with your availability this week.\n\nBest,\nMLT Careers Team",
    date: new Date().toISOString(),
  };
}

export function getDemoInboxEmails(
  senderHint?: string,
  topicHint?: string
): GmailMessageSummary[] {
  const sender = senderHint?.trim().toLowerCase();
  const topic = topicHint?.trim().toLowerCase();

  const pool: GmailMessageSummary[] = [
    getDemoInboxEmail("MLT"),
    getDemoInboxEmail("Egencia"),
    {
      ...getDemoInboxEmail("Egencia"),
      id: "demo_inbox_2",
      subject: "Receipt for your hotel in Nashville",
      snippet: "Your hotel reservation is confirmed for March 12–14.",
      body: "Your hotel reservation is confirmed for March 12–14. Total: $412. View receipt in your Egencia account.",
    },
  ];

  let filtered = pool;
  if (sender) {
    filtered = filtered.filter(
      (e) =>
        e.fromName.toLowerCase().includes(sender) ||
        e.from.toLowerCase().includes(sender)
    );
  }
  if (topic) {
    filtered = filtered.filter(
      (e) =>
        e.subject.toLowerCase().includes(topic) ||
        e.body.toLowerCase().includes(topic) ||
        e.snippet.toLowerCase().includes(topic)
    );
  }
  return filtered;
}

export async function getRecentContacts(limit = 20): Promise<Contact[]> {
  if (!isGoogleConfigured()) return [];

  const auth = await getAuthenticatedClient();
  if (!auth) return [];

  const gmail = google.gmail({ version: "v1", auth });

  try {
    const list = await gmail.users.messages.list({
      userId: "me",
      maxResults: 30,
      q: "in:sent",
    });

    const messages = list.data.messages ?? [];
    const contactMap = new Map<string, Contact>();

    for (const msg of messages.slice(0, 15)) {
      if (!msg.id || contactMap.size >= limit) break;

      const detail = await gmail.users.messages.get({
        userId: "me",
        id: msg.id,
        format: "metadata",
        metadataHeaders: ["To", "Cc"],
      });

      const headers = detail.data.payload?.headers ?? [];
      for (const h of headers) {
        if (h.name !== "To" && h.name !== "Cc") continue;
        parseEmailHeader(h.value ?? "", contactMap);
      }
    }

    return Array.from(contactMap.values());
  } catch (e) {
    console.error("[gmail] getRecentContacts:", e);
    return [];
  }
}

function parseEmailHeader(value: string, map: Map<string, Contact>): void {
  const parts = value.split(",");
  for (const part of parts) {
    const match = part.trim().match(/^(?:"?([^"]*)"?\s)?<?([^>@\s]+@[^>\s]+)>?$/);
    if (!match) continue;
    const name = (match[1] || match[2].split("@")[0]).trim();
    const email = match[2].trim().toLowerCase();
    if (!map.has(email)) {
      map.set(email, {
        id: `gmail_${email}`,
        name: name || email,
        email,
        source: "gmail",
      });
    }
  }
}

export async function getGmailAuthStatus(): Promise<GmailAuthStatus> {
  const configured = isGoogleConfigured();

  if (!configured) {
    return {
      configured: false,
      connected: false,
      message:
        "Gmail not configured on server. Demo mode is available.",
    };
  }

  const { getGoogleSession } = await import("@/services/google/session");
  const session = await getGoogleSession();

  if (!session?.accessToken) {
    return {
      configured: true,
      connected: false,
      message: "Sign in with Google to create real Gmail drafts.",
    };
  }

  return {
    configured: true,
    connected: true,
    email: session.email,
    message: `Connected as ${session.email ?? "Gmail user"}`,
  };
}
