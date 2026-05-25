import type { AuthStatus } from "@/store/coraStore";

export async function connectGmail(): Promise<{
  ok: boolean;
  status: AuthStatus;
  message: string;
}> {
  const statusRes = await fetch("/api/auth/status");
  const status = await statusRes.json();

  if (!status.configured) {
    return {
      ok: false,
      status: "unconfigured",
      message:
        "Gmail OAuth is not set up on this server. You can use Cora in demo mode — drafts save locally.",
    };
  }

  window.location.href = "/api/auth/google";
  return { ok: true, status: "connecting", message: "Redirecting to Google…" };
}
