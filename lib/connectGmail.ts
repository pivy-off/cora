import type { AuthStatus } from "@/store/coraStore";
import { fetchJsonSafe } from "@/lib/fetchJson";

export async function connectGmail(): Promise<{
  ok: boolean;
  status: AuthStatus;
  message: string;
}> {
  const result = await fetchJsonSafe<{
    configured?: boolean;
    message?: string;
  }>("/api/auth/status");

  if (!result.ok) {
    return {
      ok: false,
      status: "failed",
      message: result.error,
    };
  }

  const status = result.data;

  if (!status.configured) {
    return {
      ok: false,
      status: "unconfigured",
      message:
        "Gmail OAuth is not set up on this server. You can still use Cora in demo mode — saved drafts stay on this device.",
    };
  }

  window.location.href = "/api/auth/google";
  return { ok: true, status: "connecting", message: "Redirecting to Google…" };
}
