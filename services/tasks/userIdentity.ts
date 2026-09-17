import "server-only";

import type { GoogleSession } from "@/lib/types";
import { getGoogleSession } from "@/services/google/session";
import { TaskPersistenceError } from "./errors";

/**
 * Derive the DynamoDB partition key from a verified Google session.
 * Prefer stable Google subject ID; fall back to email for legacy sessions.
 * Never invent identity and never accept client-provided user IDs.
 */
export function deriveTaskUserId(session: GoogleSession): string {
  const sub = session.sub?.trim();
  if (sub) return `google:${sub}`;

  const email = session.email?.trim().toLowerCase();
  if (email && email.includes("@")) {
    return `google-email:${email}`;
  }

  throw new TaskPersistenceError(
    "unauthenticated",
    "No verified Google identity available for cloud tasks. Reconnect Google."
  );
}

/**
 * Load the Google session and return a DynamoDB user key, or throw 401.
 */
export async function requireTaskUserId(): Promise<string> {
  const session = await getGoogleSession();
  if (!session?.accessToken) {
    throw new TaskPersistenceError(
      "unauthenticated",
      "Connect Google to sync tasks."
    );
  }
  return deriveTaskUserId(session);
}
