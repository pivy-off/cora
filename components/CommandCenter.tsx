"use client";

import { memo } from "react";
import { motion } from "framer-motion";

export type CommandCenterContext = {
  greeting: string;
  statusLine: string;
  items: string[];
  googleConnected: boolean;
  loading: boolean;
};

type CommandCenterProps = CommandCenterContext & {
  onConnect: () => void;
};

/**
 * The home screen as an operating system, not a prompt.
 * Communicates: Cora already knows your world and is ready to execute.
 */
function CommandCenterInner({
  greeting,
  items,
  googleConnected,
  loading,
  onConnect,
}: CommandCenterProps) {
  return (
    <motion.div
      className="pointer-events-none fixed left-1/2 top-[11%] z-10 w-[min(430px,calc(100vw-2.25rem))] -translate-x-1/2"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
    >
      <h1 className="text-center text-[clamp(22px,6vw,27px)] font-semibold tracking-[-0.03em] text-[var(--cora-text)]">
        {greeting}
      </h1>
      <p className="mt-1.5 text-center text-[13.5px] leading-relaxed text-[var(--cora-text-muted)]">
        Your AI execution assistant for email, calendar, and everyday work.
      </p>
      <p className="mt-2 text-center text-[12.5px] leading-relaxed text-[var(--cora-text-secondary)]">
        Talk naturally. Cora plans, drafts, and gets work done across your apps.
      </p>

      {items.length > 0 && (
        <motion.div
          className="glass-sheet mt-6 rounded-[22px] px-5 py-4 text-left"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="cora-section-label mb-3 text-[9px] opacity-70">
            Today&apos;s overview
          </p>
          <ul className="space-y-2.5">
            {items.map((item, i) => (
              <motion.li
                key={item}
                className="flex items-start gap-2.5 text-[13.5px] leading-snug text-[var(--cora-text-secondary)]"
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.4, delay: 0.2 + i * 0.07 }}
              >
                <span className="cora-overview-dot" aria-hidden />
                <span>{item}</span>
              </motion.li>
            ))}
          </ul>
        </motion.div>
      )}

      <div className="mt-4 flex items-center justify-center gap-2">
        <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium text-[var(--cora-text-muted)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--cora-lavender)]" />
          Memory active
        </span>
        <button
          type="button"
          onClick={googleConnected ? undefined : onConnect}
          disabled={googleConnected}
          className={`glass-pill pointer-events-auto inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-medium text-[var(--cora-text-muted)] ${
            googleConnected ? "cursor-default" : "transition hover:bg-white/75"
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              googleConnected
                ? "bg-[var(--cora-mint)] shadow-[0_0_6px_var(--cora-mint)]"
                : "bg-[var(--cora-warm-deep)]"
            }`}
          />
          {googleConnected ? "Google connected" : "Demo mode"}
        </button>
      </div>

      <div className="mt-7 flex items-center justify-center gap-2">
        <span className="cora-ready-dot" aria-hidden />
        <span className="text-[12px] font-medium uppercase tracking-[0.16em] text-[var(--cora-text-muted)]">
          {loading ? "Getting oriented" : "Ready"}
        </span>
      </div>
    </motion.div>
  );
}

export const CommandCenter = memo(CommandCenterInner);
