import { google } from "googleapis";
import type { Contact } from "@/lib/types";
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
