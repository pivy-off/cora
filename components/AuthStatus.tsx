"use client";

import type { AuthStatus } from "@/store/coraStore";

type AuthStatusProps = {
  status: AuthStatus;
  email?: string | null;
  message?: string | null;
  onConnect: () => void;
  onDisconnect?: () => void;
};

export function AuthStatusBadge({
  status,
  email,
  message,
  onConnect,
  onDisconnect,
}: AuthStatusProps) {
  if (status === "connected" && email) {
    return (
      <div className="flex flex-col items-center gap-1">
        <div className="glass-pill flex items-center gap-2 rounded-full px-3 py-1.5 text-xs text-[var(--cora-text)]">
          <span className="h-2 w-2 rounded-full bg-[var(--cora-mint)] shadow-[0_0_8px_var(--cora-mint)]" />
          Gmail · {email}
        </div>
        {onDisconnect && (
          <button
            type="button"
            onClick={onDisconnect}
            className="text-[10px] text-[var(--cora-text-muted)] underline-offset-2 hover:underline"
          >
            Sign out
          </button>
        )}
      </div>
    );
  }

  if (status === "connecting") {
    return (
      <div className="glass-pill rounded-full px-3 py-1.5 text-xs text-[var(--cora-text-muted)]">
        Connecting…
      </div>
    );
  }

  if (status === "failed") {
    return (
      <div className="flex flex-col items-center gap-1">
        <span className="text-xs text-red-500/90">Connection failed</span>
        {message && (
          <span className="max-w-xs text-center text-[10px] text-[var(--cora-text-muted)]">
            {message}
          </span>
        )}
        <button
          type="button"
          onClick={onConnect}
          className="text-xs text-[var(--cora-blue)] underline-offset-2 hover:underline"
        >
          Try again
        </button>
      </div>
    );
  }

  if (status === "unconfigured") {
    return (
      <div className="glass-pill flex max-w-xs flex-col items-center gap-1 rounded-2xl px-4 py-2 text-center">
        <span className="text-xs font-medium text-[var(--cora-text)]">Demo mode</span>
        <span className="text-[10px] leading-relaxed text-[var(--cora-text-muted)]">
          Full voice workflow without Gmail. Connect when OAuth is configured.
        </span>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onConnect}
      className="glass-pill rounded-full px-3 py-1.5 text-xs font-medium text-[var(--cora-text)] transition hover:bg-white/80"
    >
      Connect Gmail
    </button>
  );
}
