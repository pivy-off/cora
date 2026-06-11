import { google } from "googleapis";
import type { GoogleSession } from "@/lib/types";
import { getGoogleSession, setGoogleSession } from "./session";

export const GMAIL_SCOPES = [
  "https://www.googleapis.com/auth/gmail.compose",
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/userinfo.email",
];

export const CALENDAR_SCOPES = [
  "https://www.googleapis.com/auth/calendar",
  "https://www.googleapis.com/auth/calendar.events",
];

/** Google People API — read saved contacts (contact resolution; fetch not implemented yet) */
export const CONTACTS_SCOPES = [
  "https://www.googleapis.com/auth/contacts.readonly",
];

export const ALL_SCOPES = [
  ...GMAIL_SCOPES,
  ...CALENDAR_SCOPES,
  ...CONTACTS_SCOPES,
];

/** Resolve redirect URI — prefers env, falls back to request origin */
export function getRedirectUri(origin?: string): string {
  if (process.env.GOOGLE_REDIRECT_URI?.trim()) {
    return process.env.GOOGLE_REDIRECT_URI.trim();
  }
  const base =
    origin ||
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    "http://localhost:3000";
  return `${base.replace(/\/$/, "")}/api/auth/google/callback`;
}

export function isGoogleConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() &&
      process.env.GOOGLE_CLIENT_SECRET?.trim()
  );
}

export function createOAuth2Client(origin?: string) {
  return new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    getRedirectUri(origin)
  );
}

export function authenticateGoogle(origin?: string, state?: string): string {
  const client = createOAuth2Client(origin);
  const url = client.generateAuthUrl({
    access_type: "offline",
    prompt: "consent",
    scope: ALL_SCOPES,
    state,
  });

  if (process.env.NODE_ENV === "development") {
    console.log("[auth] OAuth URL generated, redirect:", getRedirectUri(origin));
  }

  return url;
}

export async function handleOAuthCallback(
  code: string,
  origin?: string
): Promise<GoogleSession> {
  const client = createOAuth2Client(origin);
  const { tokens } = await client.getToken(code);

  if (!tokens.access_token) {
    throw new Error("Missing access token from Google");
  }

  if (!tokens.refresh_token) {
    console.warn(
      "[auth] No refresh_token — user may need to revoke app access and re-consent with prompt=consent"
    );
  }

  client.setCredentials(tokens);
  const oauth2 = google.oauth2({ version: "v2", auth: client });
  const userInfo = await oauth2.userinfo.get();

  const session: GoogleSession = {
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token ?? "",
    expiryDate: tokens.expiry_date ?? Date.now() + 3600 * 1000,
    email: userInfo.data.email ?? undefined,
  };

  if (!session.refreshToken) {
    const existing = await getGoogleSession();
    if (existing?.refreshToken) {
      session.refreshToken = existing.refreshToken;
    }
  }

  await setGoogleSession(session);

  if (process.env.NODE_ENV === "development") {
    console.log("[auth] Session saved for", session.email);
  }

  return session;
}

export async function refreshTokenIfNeeded(
  session: GoogleSession
): Promise<GoogleSession> {
  if (!session.refreshToken) return session;

  const bufferMs = 5 * 60 * 1000;
  if (Date.now() < session.expiryDate - bufferMs) {
    return session;
  }

  const client = createOAuth2Client();
  client.setCredentials({
    refresh_token: session.refreshToken,
    access_token: session.accessToken,
    expiry_date: session.expiryDate,
  });

  const { credentials } = await client.refreshAccessToken();
  const updated: GoogleSession = {
    accessToken: credentials.access_token ?? session.accessToken,
    refreshToken: credentials.refresh_token ?? session.refreshToken,
    expiryDate: credentials.expiry_date ?? Date.now() + 3600 * 1000,
    email: session.email,
  };

  await setGoogleSession(updated);
  return updated;
}

export async function getAuthenticatedClient() {
  let session = await getGoogleSession();
  if (!session?.accessToken) return null;

  if (session.refreshToken) {
    session = await refreshTokenIfNeeded(session);
  }

  const client = createOAuth2Client();
  client.setCredentials({
    access_token: session.accessToken,
    refresh_token: session.refreshToken,
    expiry_date: session.expiryDate,
  });

  return client;
}
