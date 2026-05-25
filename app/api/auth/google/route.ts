import { NextRequest, NextResponse } from "next/server";
import { authenticateGoogle, isGoogleConfigured } from "@/services/google/oauth";

export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;

  if (!isGoogleConfigured()) {
    return NextResponse.json(
      {
        error: "not_configured",
        message:
          "Google OAuth is not configured. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to .env.local. See README_GMAIL_SETUP.md.",
        demoModeAvailable: true,
      },
      { status: 503 }
    );
  }

  try {
    const url = authenticateGoogle(origin);
    return NextResponse.redirect(url);
  } catch (e) {
    console.error("[auth/google]", e);
    return NextResponse.redirect(
      `${origin}/?auth_error=${encodeURIComponent("oauth_init_failed")}`
    );
  }
}
