import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { GoogleSession } from "@/lib/types";

const COOKIE_NAME = "cora_google_session";
const OAUTH_STATE_COOKIE = "cora_oauth_state";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30;

function getSecret(): Uint8Array {
  const secret =
    process.env.GOOGLE_SESSION_SECRET?.trim() ||
    process.env.NEXTAUTH_SECRET?.trim();

  if (!secret) {
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "GOOGLE_SESSION_SECRET is required in production. Generate with: openssl rand -base64 32"
      );
    }
    return new TextEncoder().encode("cora-dev-secret-local-only");
  }

  return new TextEncoder().encode(secret);
}

export async function encryptSession(session: GoogleSession): Promise<string> {
  return new SignJWT({ ...session })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getSecret());
}

export async function decryptSession(
  token: string
): Promise<GoogleSession | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    return payload as unknown as GoogleSession;
  } catch {
    return null;
  }
}

export async function getGoogleSession(): Promise<GoogleSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return decryptSession(token);
}

export async function setGoogleSession(session: GoogleSession): Promise<void> {
  const cookieStore = await cookies();
  const encrypted = await encryptSession(session);
  cookieStore.set(COOKIE_NAME, encrypted, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });
}

export async function clearGoogleSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

/** OAuth CSRF state — short-lived httpOnly cookie */
export async function setOAuthState(state: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });
}

export async function consumeOAuthState(received: string | null): Promise<boolean> {
  if (!received) return false;
  const cookieStore = await cookies();
  const stored = cookieStore.get(OAUTH_STATE_COOKIE)?.value;
  cookieStore.delete(OAUTH_STATE_COOKIE);
  return stored === received;
}
