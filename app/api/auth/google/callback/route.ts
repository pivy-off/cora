import { NextRequest, NextResponse } from "next/server";
import { handleOAuthCallback } from "@/services/google/oauth";
import { consumeOAuthState } from "@/services/google/session";

const ERROR_MESSAGES: Record<string, string> = {
  access_denied: "Google sign-in was cancelled.",
  missing_code: "Authorization code missing. Try connecting again.",
  token_exchange_failed: "Could not complete sign-in. Check redirect URI in Google Console.",
  oauth_init_failed: "Could not start Google sign-in.",
  invalid_state: "Sign-in session expired. Please try connecting again.",
};

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const error = searchParams.get("error");
  const state = searchParams.get("state");

  if (error) {
    const msg = ERROR_MESSAGES[error] ?? error;
    return NextResponse.redirect(
      `${origin}/?auth_error=${encodeURIComponent(msg)}`
    );
  }

  const stateValid = await consumeOAuthState(state);
  if (!stateValid) {
    return NextResponse.redirect(
      `${origin}/?auth_error=${encodeURIComponent(ERROR_MESSAGES.invalid_state)}`
    );
  }

  if (!code) {
    return NextResponse.redirect(
      `${origin}/?auth_error=${encodeURIComponent(ERROR_MESSAGES.missing_code)}`
    );
  }

  try {
    await handleOAuthCallback(code, origin);
    return NextResponse.redirect(`${origin}/?auth_success=1`);
  } catch (e) {
    const detail = e instanceof Error ? e.message : "unknown";
    console.error("[auth/callback]", detail, e);
    return NextResponse.redirect(
      `${origin}/?auth_error=${encodeURIComponent(ERROR_MESSAGES.token_exchange_failed)}`
    );
  }
}
