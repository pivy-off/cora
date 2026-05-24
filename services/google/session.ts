import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { GoogleSession } from "@/lib/types";

const COOKIE_NAME = "cora_google_session";
const COOKIE_MAX_AGE = 60 * 60 * 24 * 30; // 30 days

function getSecret(): Uint8Array {
  const secret =
    process.env.GOOGLE_SESSION_SECRET ||
    process.env.NEXTAUTH_SECRET ||
    "cora-dev-secret-change-in-production";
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
